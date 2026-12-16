import type { Prisma } from "@prisma/client";
import { Router } from "express";

import { prisma } from "../lib/prisma";
import { optionalAuth } from "../middleware/auth";

const router = Router();

function queryString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

router.get("/", optionalAuth, async (req, res, next) => {
  try {
    const category = queryString(req.query.category);
    const q = queryString(req.query.q);
    const includeInactive =
      queryString(req.query.includeInactive) === "true" && req.user?.role === "ADMIN";

    const where: Prisma.ServiceWhereInput = {};
    if (!includeInactive) {
      where.isActive = true;
    }
    if (category && category !== "All") {
      where.category = category;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const services = await prisma.service.findMany({
      where,
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    const activeCategoryRows = await prisma.service.findMany({
      where: { isActive: true },
      select: { category: true },
      distinct: ["category"],
    });

    const categories = activeCategoryRows.map((row) => row.category).sort();
    return res.status(200).json({ services, categories });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const service = await prisma.service.findUnique({ where: { id: req.params.id } });
    if (!service) {
      return res.status(404).json({ error: "Service not found" });
    }
    return res.status(200).json({ service });
  } catch (error) {
    return next(error);
  }
});

export default router;
