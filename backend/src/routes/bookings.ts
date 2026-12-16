import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";

import { VALID_TIME_SLOTS, isValidFutureOrTodayDate } from "../lib/constants";
import { prisma } from "../lib/prisma";
import { requireApprovedProvider, requireAuth, requireRole } from "../middleware/auth";

const router = Router();

const publicUserSelect = { id: true, name: true, phone: true } as const;

function formatValidationError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`)
    .join("; ");
}

function isSerializationConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

const createBookingSchema = z.object({
  serviceId: z.string().min(1),
  address: z.string().trim().min(5),
  scheduledDate: z.string(),
  timeSlot: z.string(),
  notes: z.string().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(["IN_PROGRESS", "COMPLETED"]),
});

const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(2).max(500),
});

router.post("/", requireAuth, requireRole("CUSTOMER"), async (req, res, next) => {
  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  const { serviceId, address, scheduledDate, timeSlot, notes } = parsed.data;

  if (!isValidFutureOrTodayDate(scheduledDate)) {
    return res
      .status(400)
      .json({ error: "scheduledDate must be a valid future date in YYYY-MM-DD format" });
  }
  if (!(VALID_TIME_SLOTS as readonly string[]).includes(timeSlot)) {
    return res
      .status(400)
      .json({ error: `Invalid timeSlot. Must be one of: ${VALID_TIME_SLOTS.join(", ")}` });
  }

  try {
    const service = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!service) {
      return res.status(404).json({ error: "Service not found" });
    }
    if (!service.isActive) {
      return res.status(400).json({ error: "Service is not active" });
    }

    const customerId = req.user!.id;
    const outcome = await prisma.$transaction(
      async (tx) => {
        const conflict = await tx.booking.findFirst({
          where: {
            customerId,
            serviceId,
            scheduledDate,
            timeSlot,
            status: { not: "CANCELLED" },
          },
          select: { id: true },
        });
        if (conflict) {
          return { conflict: true } as const;
        }
        const booking = await tx.booking.create({
          data: {
            customerId,
            providerId: null,
            serviceId,
            address,
            scheduledDate,
            timeSlot,
            status: "PENDING",
            priceSnapshot: service.basePrice,
            notes: notes?.trim() ? notes.trim() : null,
          },
          include: { service: true },
        });
        return { conflict: false, booking } as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (outcome.conflict) {
      return res
        .status(409)
        .json({ error: "You already have a booking for this service and time slot" });
    }
    return res.status(201).json({ booking: outcome.booking });
  } catch (error) {
    if (isSerializationConflict(error)) {
      return res
        .status(409)
        .json({ error: "You already have a booking for this service and time slot" });
    }
    return next(error);
  }
});

router.get("/my", requireAuth, requireRole("CUSTOMER"), async (req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { customerId: req.user!.id },
      orderBy: { createdAt: "desc" },
      include: {
        service: true,
        provider: { select: publicUserSelect },
        review: true,
      },
    });
    return res.status(200).json({ bookings });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id/cancel", requireAuth, requireRole("CUSTOMER"), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: String(req.params.id) } });
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (booking.customerId !== req.user!.id) {
      return res.status(403).json({ error: "Forbidden" });
    }
    if (booking.status !== "PENDING") {
      return res
        .status(400)
        .json({ error: "Only pending bookings can be cancelled by customer" });
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CANCELLED" },
      include: {
        service: true,
        provider: { select: publicUserSelect },
        review: true,
      },
    });
    return res.status(200).json({ booking: updated });
  } catch (error) {
    return next(error);
  }
});

router.get(
  "/available",
  requireAuth,
  requireRole("PROVIDER"),
  requireApprovedProvider,
  async (req, res, next) => {
    try {
      const bookings = await prisma.booking.findMany({
        where: { status: "PENDING", providerId: null },
        orderBy: [{ scheduledDate: "asc" }, { timeSlot: "asc" }],
        include: {
          service: true,
          customer: { select: publicUserSelect },
        },
      });
      return res.status(200).json({ bookings });
    } catch (error) {
      return next(error);
    }
  },
);

router.get("/provider", requireAuth, requireRole("PROVIDER"), async (req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { providerId: req.user!.id },
      orderBy: [{ scheduledDate: "asc" }, { timeSlot: "asc" }],
      include: {
        service: true,
        customer: { select: publicUserSelect },
        review: true,
      },
    });
    return res.status(200).json({ bookings });
  } catch (error) {
    return next(error);
  }
});

router.patch(
  "/:id/accept",
  requireAuth,
  requireRole("PROVIDER"),
  requireApprovedProvider,
  async (req, res, next) => {
    const providerId = req.user!.id;
    try {
      const outcome = await prisma.$transaction(
        async (tx) => {
          const booking = await tx.booking.findUnique({ where: { id: String(req.params.id) } });
          if (!booking) {
            return { kind: "not_found" } as const;
          }
          if (booking.status !== "PENDING" || booking.providerId !== null) {
            return { kind: "unavailable" } as const;
          }
          const overlap = await tx.booking.findFirst({
            where: {
              providerId,
              status: { in: ["ACCEPTED", "IN_PROGRESS"] },
              scheduledDate: booking.scheduledDate,
              timeSlot: booking.timeSlot,
            },
            select: { id: true },
          });
          if (overlap) {
            return { kind: "overlap" } as const;
          }
          const updated = await tx.booking.update({
            where: { id: booking.id },
            data: { providerId, status: "ACCEPTED" },
            include: {
              service: true,
              customer: { select: publicUserSelect },
            },
          });
          return { kind: "ok", booking: updated } as const;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      if (outcome.kind === "not_found") {
        return res.status(404).json({ error: "Booking not found" });
      }
      if (outcome.kind === "unavailable") {
        return res.status(409).json({ error: "Booking is no longer available" });
      }
      if (outcome.kind === "overlap") {
        return res
          .status(409)
          .json({ error: "You already have an overlapping booking in this time slot" });
      }
      return res.status(200).json({ booking: outcome.booking });
    } catch (error) {
      if (isSerializationConflict(error)) {
        return res.status(409).json({ error: "Booking is no longer available" });
      }
      return next(error);
    }
  },
);

router.patch(
  "/:id/status",
  requireAuth,
  requireRole("PROVIDER"),
  requireApprovedProvider,
  async (req, res, next) => {
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatValidationError(parsed.error) });
    }

    try {
      const booking = await prisma.booking.findUnique({ where: { id: String(req.params.id) } });
      if (!booking) {
        return res.status(404).json({ error: "Booking not found" });
      }
      if (booking.providerId !== req.user!.id) {
        return res.status(403).json({ error: "You are not assigned to this booking" });
      }

      const allowedTransitions: Partial<Record<string, string[]>> = {
        ACCEPTED: ["IN_PROGRESS"],
        IN_PROGRESS: ["COMPLETED"],
      };
      if (!(allowedTransitions[booking.status] ?? []).includes(parsed.data.status)) {
        return res.status(400).json({ error: "Invalid booking status transition" });
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: { status: parsed.data.status },
        include: {
          service: true,
          customer: { select: publicUserSelect },
        },
      });
      return res.status(200).json({ booking: updated });
    } catch (error) {
      return next(error);
    }
  },
);

router.post("/:id/review", requireAuth, requireRole("CUSTOMER"), async (req, res, next) => {
  const parsed = createReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  try {
    const booking = await prisma.booking.findUnique({
      where: { id: String(req.params.id) },
      include: { review: true },
    });
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    if (booking.customerId !== req.user!.id) {
      return res.status(403).json({ error: "Forbidden" });
    }
    if (booking.status !== "COMPLETED") {
      return res.status(400).json({ error: "You can only review a completed booking" });
    }
    if (!booking.providerId) {
      return res.status(400).json({ error: "Booking has no assigned provider" });
    }
    if (booking.review) {
      return res.status(409).json({ error: "This booking has already been reviewed" });
    }

    const review = await prisma.review.create({
      data: {
        bookingId: booking.id,
        customerId: req.user!.id,
        providerId: booking.providerId,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      },
    });
    return res.status(201).json({ review });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return res.status(409).json({ error: "This booking has already been reviewed" });
    }
    return next(error);
  }
});

export default router;
