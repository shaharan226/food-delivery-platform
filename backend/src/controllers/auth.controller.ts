
import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { z } from "zod";
import prisma from "../prisma";

// Public registration is restricted to CUSTOMER accounts.
const registerSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(1),
  })
  .strict();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const REFRESH_DAYS = 7;

const refreshCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: REFRESH_DAYS * 24 * 60 * 60 * 1000,
};

const hash = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

function signAccess(userId: number, role: string) {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET as string,
    { expiresIn: "15m" }
  );
}

function createRefreshToken(userId: number, role: string) {
  return jwt.sign(
    {
      userId,
      role,
      jti: crypto.randomUUID(),
    },
    process.env.JWT_REFRESH_SECRET as string,
    { expiresIn: `${REFRESH_DAYS}d` }
  );
}

async function issueRefresh(userId: number, role: string) {
  const token = createRefreshToken(userId, role);

  await prisma.refreshToken.create({
    data: {
      tokenHash: hash(token),
      userId,
      expiresAt: new Date(
        Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000
      ),
    },
  });

  return token;
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }

    const { email, password, name } = parsed.data;

    if (await prisma.user.findUnique({ where: { email } })) {
      return res.status(409).json({
        error: "Email already registered",
      });
    }

    const user = await prisma.user.create({
      data: {
        email,
        name,
        role: "CUSTOMER",
        passwordHash: await bcrypt.hash(password, 10),
      },
    });

    return res.status(201).json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
  } catch (e) {
    next(e);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input" });
    }

    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        error: "Wrong email or password",
      });
    }

    const accessToken = signAccess(user.id, user.role);
    const refreshToken = await issueRefresh(user.id, user.role);

    res.cookie("refreshToken", refreshToken, refreshCookie);

    return res.status(200).json({
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = req.cookies?.refreshToken;

    if (!token) {
      return res.status(401).json({
        error: "No refresh token",
      });
    }

    let payload: { userId: number };

    try {
      payload = jwt.verify(
        token,
        process.env.JWT_REFRESH_SECRET as string
      ) as { userId: number };
    } catch {
      return res.status(401).json({
        error: "Invalid refresh token",
      });
    }

    if (
      !payload ||
      !Number.isInteger(payload.userId) ||
      payload.userId <= 0
    ) {
      return res.status(401).json({
        error: "Invalid refresh token payload",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user) {
      return res.status(401).json({
        error: "User not found",
      });
    }

    const newRefreshToken = createRefreshToken(user.id, user.role);
    const now = new Date();

    // Atomic rotation: only one concurrent request can revoke
    // the old token and create its replacement.
    const rotated = await prisma.$transaction(async (tx) => {
      const result = await tx.refreshToken.updateMany({
        where: {
          tokenHash: hash(token),
          userId: user.id,
          revoked: false,
          expiresAt: { gt: now },
        },
        data: {
          revoked: true,
        },
      });

      if (result.count !== 1) {
        return false;
      }

      await tx.refreshToken.create({
        data: {
          tokenHash: hash(newRefreshToken),
          userId: user.id,
          expiresAt: new Date(
            now.getTime() + REFRESH_DAYS * 24 * 60 * 60 * 1000
          ),
        },
      });

      return true;
    });

    if (!rotated) {
      return res.status(401).json({
        error: "Refresh token is invalid, expired or already used",
      });
    }

    res.cookie("refreshToken", newRefreshToken, refreshCookie);

    return res.status(200).json({
      accessToken: signAccess(user.id, user.role),
    });
  } catch (e) {
    next(e);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = req.cookies?.refreshToken;

    if (token) {
      await prisma.refreshToken.updateMany({
        where: {
          tokenHash: hash(token),
          revoked: false,
        },
        data: {
          revoked: true,
        },
      });
    }

    res.clearCookie("refreshToken", refreshCookie);

    return res.status(200).json({
      message: "Logged out",
    });
  } catch (e) {
    next(e);
  }
}
