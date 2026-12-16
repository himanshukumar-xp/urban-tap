import { BookingStatus, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";

import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

const fullPublicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  providerStatus: true,
  createdAt: true,
  updatedAt: true,
} as const;

function formatValidationError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`)
    .join("; ");
}

function isDuplicateNameError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function isSerializationConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

const createServiceSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().trim().min(1),
  description: z.string().trim().min(1),
  basePrice: z.number().int().positive(),
  durationMins: z.number().int().positive(),
  isActive: z.boolean().optional(),
});

const updateServiceSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    basePrice: z.number().int().positive().optional(),
    durationMins: z.number().int().positive().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, { message: "At least one field is required" });

const updateProviderStatusSchema = z.object({
  providerStatus: z.enum(["APPROVED", "SUSPENDED", "PENDING"]),
});

const reassignSchema = z.object({
  providerId: z.string().min(1),
});

const bookingStatusFilterSchema = z.enum([
  "PENDING",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

router.get("/metrics", async (_req, res, next) => {
  try {
    const totalUsers = await prisma.user.count();
    const totalCustomers = await prisma.user.count({ where: { role: "CUSTOMER" } });
    const activeProviders = await prisma.user.count({
      where: { role: "PROVIDER", providerStatus: "APPROVED" },
    });
    const pendingProviders = await prisma.user.count({
      where: { role: "PROVIDER", providerStatus: "PENDING" },
    });
    const grouped = await prisma.booking.groupBy({
      by: ["status"],
      _count: { _all: true },
    });
    const bookingsByStatus: Record<string, number> = {
      PENDING: 0,
      ACCEPTED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const row of grouped) {
      bookingsByStatus[row.status] = row._count._all;
    }
    const revenue = await prisma.booking.aggregate({
      where: { status: "COMPLETED" },
      _sum: { priceSnapshot: true },
    });

    return res.status(200).json({
      totalUsers,
      totalCustomers,
      activeProviders,
      pendingProviders,
      bookingsByStatus,
      totalRevenueCompleted: revenue._sum.priceSnapshot ?? 0,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/services", async (req, res, next) => {
  const parsed = createServiceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  try {
    const existing = await prisma.service.findUnique({ where: { name: parsed.data.name } });
    if (existing) {
      return res.status(409).json({ error: "Service name already exists" });
    }
    const service = await prisma.service.create({
      data: { ...parsed.data, isActive: parsed.data.isActive ?? true },
    });
    return res.status(201).json({ service });
  } catch (error) {
    if (isDuplicateNameError(error)) {
      return res.status(409).json({ error: "Service name already exists" });
    }
    return next(error);
  }
});

router.patch("/services/:id", async (req, res, next) => {
  const parsed = updateServiceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  try {
    const existing = await prisma.service.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      return res.status(404).json({ error: "Service not found" });
    }
    const service = await prisma.service.update({
      where: { id: existing.id },
      data: parsed.data,
    });
    return res.status(200).json({ service });
  } catch (error) {
    if (isDuplicateNameError(error)) {
      return res.status(409).json({ error: "Service name already exists" });
    }
    return next(error);
  }
});

router.get("/providers", async (_req, res, next) => {
  try {
    const providers = await prisma.user.findMany({
      where: { role: "PROVIDER" },
      select: fullPublicUserSelect,
      orderBy: { createdAt: "asc" },
    });

    const completedByProvider = new Map<string, number>();
    const ratingsByProvider = new Map<string, number | null>();
    if (providers.length > 0) {
      const jobRows = await prisma.booking.groupBy({
        by: ["providerId"],
        where: { providerId: { in: providers.map((p) => p.id) }, status: "COMPLETED" },
        _count: { _all: true },
      });
      for (const row of jobRows) {
        if (row.providerId) completedByProvider.set(row.providerId, row._count._all);
      }

      const ratingRows = await prisma.review.groupBy({
        by: ["providerId"],
        where: { providerId: { in: providers.map((p) => p.id) } },
        _avg: { rating: true },
      });
      for (const row of ratingRows) {
        ratingsByProvider.set(
          row.providerId,
          row._avg.rating === null ? null : Math.round(row._avg.rating * 10) / 10,
        );
      }
    }

    const enriched = providers.map((provider) => ({
      ...provider,
      completedJobsCount: completedByProvider.get(provider.id) ?? 0,
      averageRating: ratingsByProvider.get(provider.id) ?? null,
    }));
    return res.status(200).json({ providers: enriched });
  } catch (error) {
    return next(error);
  }
});

router.patch("/providers/:id/status", async (req, res, next) => {
  const parsed = updateProviderStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    if (user.role !== "PROVIDER") {
      return res.status(400).json({ error: "Target user is not a provider" });
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { providerStatus: parsed.data.providerStatus },
      select: fullPublicUserSelect,
    });
    return res.status(200).json({ provider: updated });
  } catch (error) {
    return next(error);
  }
});

router.get("/bookings", async (req, res, next) => {
  try {
    let status: BookingStatus | undefined;
    if (typeof req.query.status === "string" && req.query.status.length > 0) {
      const parsed = bookingStatusFilterSchema.safeParse(req.query.status);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid status filter" });
      }
      status = parsed.data;
    }

    const bookings = await prisma.booking.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        service: true,
        customer: { select: fullPublicUserSelect },
        provider: { select: fullPublicUserSelect },
        review: true,
      },
    });
    return res.status(200).json({ bookings });
  } catch (error) {
    return next(error);
  }
});

router.patch("/bookings/:id/reassign", async (req, res, next) => {
  const parsed = reassignSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  const { providerId } = parsed.data;
  try {
    const outcome = await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findUnique({ where: { id: String(req.params.id) } });
        if (!booking) {
          return { kind: "not_found" } as const;
        }
        if (booking.status === "COMPLETED" || booking.status === "CANCELLED") {
          return { kind: "bad_booking_status" } as const;
        }

        const provider = await tx.user.findUnique({ where: { id: providerId } });
        if (!provider) {
          return { kind: "provider_not_found" } as const;
        }
        if (provider.role !== "PROVIDER") {
          return { kind: "not_provider" } as const;
        }
        if (provider.providerStatus !== "APPROVED") {
          return { kind: "not_approved" } as const;
        }

        const overlap = await tx.booking.findFirst({
          where: {
            providerId,
            status: { in: ["ACCEPTED", "IN_PROGRESS"] },
            scheduledDate: booking.scheduledDate,
            timeSlot: booking.timeSlot,
            id: { not: booking.id },
          },
          select: { id: true },
        });
        if (overlap) {
          return { kind: "overlap" } as const;
        }

        const updated = await tx.booking.update({
          where: { id: booking.id },
          data: {
            providerId,
            status: booking.status === "PENDING" ? "ACCEPTED" : booking.status,
          },
          include: {
            service: true,
            customer: { select: fullPublicUserSelect },
            provider: { select: fullPublicUserSelect },
          },
        });
        return { kind: "ok", booking: updated } as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (outcome.kind === "not_found") {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (outcome.kind === "bad_booking_status") {
      return res.status(400).json({ error: "Cannot reassign a completed or cancelled booking" });
    }
    if (outcome.kind === "provider_not_found") {
      return res.status(400).json({ error: "Target provider not found" });
    }
    if (outcome.kind === "not_provider") {
      return res.status(400).json({ error: "Target user is not a provider" });
    }
    if (outcome.kind === "not_approved") {
      return res.status(400).json({ error: "Target provider is not approved" });
    }
    if (outcome.kind === "overlap") {
      return res
        .status(409)
        .json({ error: "Provider has an overlapping booking in this time slot" });
    }
    return res.status(200).json({ booking: outcome.booking });
  } catch (error) {
    if (isSerializationConflict(error)) {
      return res.status(409).json({ error: "Provider has an overlapping booking in this time slot" });
    }
    return next(error);
  }
});

router.patch("/bookings/:id/cancel", async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: String(req.params.id) } });
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (booking.status === "COMPLETED") {
      return res.status(400).json({ error: "Completed bookings cannot be cancelled" });
    }
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CANCELLED" },
      include: {
        service: true,
        customer: { select: fullPublicUserSelect },
        provider: { select: fullPublicUserSelect },
        review: true,
      },
    });
    return res.status(200).json({ booking: updated });
  } catch (error) {
    return next(error);
  }
});

export default router;
