import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { z } from "zod";
import prisma from "../prisma";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  role: z.enum(["CUSTOMER", "RESTAURANT", "RIDER"]).default("CUSTOMER"),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });

const REFRESH_DAYS = 7;
const refreshCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: REFRESH_DAYS * 24 * 60 * 60 * 1000,
};

const hash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

function signAccess(userId: number, role: string) {
  return jwt.sign({ userId, role }, process.env.JWT_SECRET as string, { expiresIn: "15m" });
}

async function issueRefresh(userId: number, role: string) {
  const token = jwt.sign({ userId, role, jti: crypto.randomUUID() }, process.env.JWT_REFRESH_SECRET as string, {
    expiresIn: `${REFRESH_DAYS}d`,
  });
  await prisma.refreshToken.create({
    data: {
      tokenHash: hash(token),
      userId,
      expiresAt: new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000),
    },
  });
  return token;
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
    const { email, password, name, role } = parsed.data;
    if (await prisma.user.findUnique({ where: { email } })) {
      return res.status(409).json({ error: "Email already registered" });
    }
    const user = await prisma.user.create({
      data: { email, name, role, passwordHash: await bcrypt.hash(password, 10) },
    });
    res.status(201).json({ id: user.id, email: user.email, name: user.name, role: user.role });
  } catch (e) {
    next(e);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Wrong email or password" });
    }
    const accessToken = signAccess(user.id, user.role);
    res.cookie("refreshToken", await issueRefresh(user.id, user.role), refreshCookie);
    res.status(200).json({ accessToken, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (e) {
    next(e);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return res.status(401).json({ error: "No refresh token" });
    let payload: { userId: number; role: string };
    try {
      payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET as string) as { userId: number; role: string };
    } catch {
      return res.status(401).json({ error: "Invalid refresh token" });
    }
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hash(token) } });
    if (!stored || stored.revoked || stored.expiresAt < new Date()) {
      // reuse of an old token: revoke everything for this user
      if (stored) await prisma.refreshToken.updateMany({ where: { userId: stored.userId }, data: { revoked: true } });
      return res.status(401).json({ error: "Refresh token revoked" });
    }
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revoked: true } });
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) return res.status(401).json({ error: "User not found" });
    res.cookie("refreshToken", await issueRefresh(user.id, user.role), refreshCookie);
    res.status(200).json({ accessToken: signAccess(user.id, user.role) });
  } catch (e) {
    next(e);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      await prisma.refreshToken.updateMany({ where: { tokenHash: hash(token) }, data: { revoked: true } });
    }
    res.clearCookie("refreshToken", refreshCookie);
    res.status(200).json({ message: "Logged out" });
  } catch (e) {
    next(e);
  }
}