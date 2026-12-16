import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { ProviderStatus, Role } from "@prisma/client";

import { prisma } from "../lib/prisma";

export interface AuthUser {
  id: string;
  role: Role;
  providerStatus: ProviderStatus | null;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

class AuthError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return secret;
}

export function signToken(userId: string): string {
  return jwt.sign({ userId }, getJwtSecret(), { expiresIn: "7d" });
}

async function authenticateRequest(req: Request): Promise<AuthUser> {
  const header = req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : null;
  if (!token) {
    throw new AuthError(401, "Authentication required");
  }

  const secret = getJwtSecret();
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, secret) as jwt.JwtPayload;
  } catch {
    throw new AuthError(401, "Invalid or expired token");
  }

  const userId = payload.userId;
  if (typeof userId !== "string" || userId.length === 0) {
    throw new AuthError(401, "Invalid or expired token");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError(401, "User not found");
  }

  return {
    id: user.id,
    role: user.role,
    providerStatus: user.providerStatus,
    email: user.email,
    name: user.name,
  };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    req.user = await authenticateRequest(req);
    next();
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}

export function requireApprovedProvider(req: Request, res: Response, next: NextFunction): void {
  if (req.user?.role === "PROVIDER" && req.user.providerStatus !== "APPROVED") {
    res.status(403).json({ error: "Provider account is pending approval or suspended" });
    return;
  }
  next();
}

export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.header("Authorization")) {
    next();
    return;
  }
  await requireAuth(req, res, next);
}
