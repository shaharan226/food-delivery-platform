import { Request, Response, NextFunction } from "express";

const allowedOrigin =
  process.env.FRONTEND_URL || "http://localhost:3000";

export function verifyOrigin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const origin = req.get("origin");

  if (!origin) {
    if (process.env.NODE_ENV === "test") {
      return next();
    }

    return res.status(403).json({
      error: "Origin header is required",
    });
  }

  if (origin !== allowedOrigin) {
    return res.status(403).json({
      error: "Invalid request origin",
    });
  }

  return next();
}