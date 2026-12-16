import bcrypt from "bcryptjs";
import { Prisma, type User } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";

import { prisma } from "../lib/prisma";
import { requireAuth, signToken } from "../middleware/auth";

const router = Router();

function toPublicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    providerStatus: user.providerStatus,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function formatValidationError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`)
    .join("; ");
}

const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email(),
  password: z.string().min(6),
  phone: z.string().optional(),
  role: z.enum(["CUSTOMER", "PROVIDER", "ADMIN"]),
});

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

router.post("/register", async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  const { name, password, phone, role } = parsed.data;
  const email = parsed.data.email.trim().toLowerCase();

  if (role === "ADMIN") {
    return res.status(403).json({ error: "Admin registration is not allowed" });
  }

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        phone: phone?.trim() ? phone.trim() : null,
        role,
        providerStatus: role === "PROVIDER" ? "PENDING" : null,
      },
    });

    return res.status(201).json({ token: signToken(user.id), user: toPublicUser(user) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return res.status(409).json({ error: "Email already registered" });
    }
    return next(error);
  }
});

router.post("/login", async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const { password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    return res.status(200).json({ token: signToken(user.id), user: toPublicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    return res.status(200).json({ user: toPublicUser(user) });
  } catch (error) {
    return next(error);
  }
});

export default router;
