import cors from "cors";
import dotenv from "dotenv";
import express, { type NextFunction, type Request, type Response } from "express";

dotenv.config();

import adminRoutes from "./routes/admin";
import authRoutes from "./routes/auth";
import bookingRoutes from "./routes/bookings";
import serviceRoutes from "./routes/services";

export const app = express();

app.use(cors());
app.use(express.json());

const healthHandler = (_req: Request, res: Response): void => {
  res.json({ status: "ok" });
};

app.get("/api/health", healthHandler);
app.get("/health", healthHandler);

app.use("/api/auth", authRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/admin", adminRoutes);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof SyntaxError) {
    res.status(400).json({ error: "Invalid JSON in request body" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
