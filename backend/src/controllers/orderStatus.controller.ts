import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../prisma";
import { AuthRequest } from "../middleware/auth.middleware";
import { emitOrderUpdate } from "../socket";

const bodySchema = z.object({
  status: z.enum(["ACCEPTED", "PREPARING", "READY", "PICKED_UP", "DELIVERED", "CANCELLED"]),
});

// role -> { newStatus: required current status }
const restaurantFlow: Record<string, string> = {
  ACCEPTED: "PLACED",
  PREPARING: "ACCEPTED",
  READY: "PREPARING",
  CANCELLED: "PLACED",
};
const riderFlow: Record<string, string> = {
  PICKED_UP: "READY",
  DELIVERED: "PICKED_UP",
};

export async function updateStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const p = bodySchema.safeParse(req.body);
    if (!Number.isInteger(id) || !p.success) return res.status(400).json({ error: "Invalid input" });
    const { status } = p.data;
    const { userId, role } = req.user!;

    const order = await prisma.order.findUnique({ where: { id }, include: { restaurant: true } });
    if (!order) return res.status(404).json({ error: "Order not found" });

    const data: { status: typeof status; riderId?: number } = { status };

    if (role === "RESTAURANT") {
      if (order.restaurant.ownerId !== userId) return res.status(403).json({ error: "Forbidden" });
      if (restaurantFlow[status] !== order.status) return res.status(409).json({ error: "Invalid status change" });
    } else if (role === "RIDER") {
      if (riderFlow[status] !== order.status) return res.status(409).json({ error: "Invalid status change" });
      if (status === "PICKED_UP") data.riderId = userId;
      if (status === "DELIVERED" && order.riderId !== userId) return res.status(403).json({ error: "Forbidden" });
    } else {
      return res.status(403).json({ error: "Forbidden" });
    }

    const updated = await prisma.order.update({ where: { id }, data });
    emitOrderUpdate(updated);
    res.status(200).json(updated);
  } catch (e) {
    next(e);
  }
}

export async function kitchenOrders(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const orders = await prisma.order.findMany({
      where: { restaurant: { ownerId: req.user!.userId } },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });
    res.status(200).json(orders);
  } catch (e) {
    next(e);
  }
}

export async function readyOrders(_req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.status(200).json(await prisma.order.findMany({ where: { status: "READY", riderId: null } }));
  } catch (e) {
    next(e);
  }
}