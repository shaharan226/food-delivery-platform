
import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../prisma";
import { AuthRequest } from "../middleware/auth.middleware";
import { emitOrderUpdate } from "../socket";

const bodySchema = z.object({
  status: z.enum([
    "ACCEPTED",
    "PREPARING",
    "READY",
    "PICKED_UP",
    "DELIVERED",
    "CANCELLED",
  ]),
});

// New status -> required current status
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

export async function updateStatus(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const id = Number(req.params.id);
    const parsed = bodySchema.safeParse(req.body);

    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      return res.status(400).json({
        error: "Invalid input",
      });
    }

    const { status } = parsed.data;
    const { userId, role } = req.user!;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!order) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    let result;

    if (role === "RESTAURANT") {
      // Verify restaurant ownership.
      if (order.restaurant.ownerId !== userId) {
        return res.status(403).json({
          error: "Forbidden",
        });
      }

      // Validate restaurant status transition.
      if (restaurantFlow[status] !== order.status) {
        return res.status(409).json({
          error: "Invalid status change",
        });
      }

      // Atomic update: only succeeds if status is unchanged.
      result = await prisma.order.updateMany({
        where: {
          id,
          restaurantId: order.restaurantId,
          status: order.status,
        },
        data: {
          status,
        },
      });
    } else if (role === "RIDER") {
      // Validate rider status transition.
      if (riderFlow[status] !== order.status) {
        return res.status(409).json({
          error: "Invalid status change",
        });
      }

      if (status === "PICKED_UP") {
        // Atomic claim: only one rider can claim an unassigned READY order.
        result = await prisma.order.updateMany({
          where: {
            id,
            status: "READY",
            riderId: null,
          },
          data: {
            status: "PICKED_UP",
            riderId: userId,
          },
        });
      } else {
        // A rider can deliver only their own picked-up order.
        if (order.riderId !== userId) {
          return res.status(403).json({
            error: "Forbidden",
          });
        }

        result = await prisma.order.updateMany({
          where: {
            id,
            status: "PICKED_UP",
            riderId: userId,
          },
          data: {
            status: "DELIVERED",
          },
        });
      }
    } else {
      return res.status(403).json({
        error: "Forbidden",
      });
    }

    // Another request may have changed the order first.
    if (result.count !== 1) {
      return res.status(409).json({
        error: "Order status has changed. Please refresh and try again.",
      });
    }

    const updated = await prisma.order.findUnique({
      where: { id },
    });

    if (!updated) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    emitOrderUpdate(updated);

    return res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
}

export async function kitchenOrders(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const orders = await prisma.order.findMany({
      where: {
        restaurant: {
          ownerId: req.user!.userId,
        },
      },
      include: {
        items: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json(orders);
  } catch (error) {
    next(error);
  }
}

export async function readyOrders(
  _req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const orders = await prisma.order.findMany({
      where: {
        status: "READY",
        riderId: null,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return res.status(200).json(orders);
  } catch (error) {
    next(error);
  }
}
