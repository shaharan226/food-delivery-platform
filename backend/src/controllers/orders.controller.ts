import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../prisma";
import { AuthRequest } from "../middleware/auth.middleware";

const orderSchema = z.object({
  restaurantId: z.number().int(),
    deliveryAddress: z.string().min(5).max(300),
      customerPhone: z.string().regex(/^[0-9]{10}$/, "Phone must be 10 digits"),
  items: z
    .array(z.object({ menuItemId: z.number().int(), quantity: z.number().int().min(1).max(50) }))
    .min(1),
});

export async function placeOrder(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const p = orderSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: "Invalid order" });
           const { restaurantId, items, deliveryAddress, customerPhone } = p.data;

    const order = await prisma.$transaction(async (tx) => {
      const ids = items.map((i) => i.menuItemId);
      const menu = await tx.menuItem.findMany({ where: { id: { in: ids }, restaurantId, available: true } });
      if (menu.length !== new Set(ids).size) throw new Error("BAD_ITEMS");

      let totalCents = 0;
      const lines = items.map((i) => {
        const m = menu.find((x) => x.id === i.menuItemId)!;
        const cents = Math.round(Number(m.price) * 100);
        totalCents += cents * i.quantity;
        return { menuItemId: m.id, quantity: i.quantity, unitPrice: m.price };
      });

      return tx.order.create({
        data: {
          customerId: req.user!.userId,
          restaurantId,
          deliveryAddress,
                    customerPhone,
          totalPrice: totalCents / 100,
          items: { create: lines },
        },
        include: { items: true },
      });
    });

    res.status(201).json(order);
  } catch (e) {
    if (e instanceof Error && e.message === "BAD_ITEMS") {
      return res.status(400).json({ error: "Some items are invalid or unavailable" });
    }
    next(e);
  }
}

export async function myOrders(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const orders = await prisma.order.findMany({
      where: { customerId: req.user!.userId },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });
    res.status(200).json(orders);
  } catch (e) {
    next(e);
  }
}