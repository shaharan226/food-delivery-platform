import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export type Role = "CUSTOMER" | "RESTAURANT" | "RIDER" | "ADMIN";

export interface AuthRequest extends Request {
  user?: { userId: number; role: Role };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) return res.status(401).json({ error: "Not logged in" });
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: number; role: Role };
    req.user = { userId: p.userId, role: p.role };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireRole(...roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
}