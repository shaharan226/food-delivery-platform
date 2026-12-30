
import { Server as HttpServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import prisma from "./prisma";

let io: Server | null = null;

export function initSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:3000",
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;

    if (!token) {
      return next(new Error("Unauthorized"));
    }

    try {
      const p = jwt.verify(
        token,
        process.env.JWT_SECRET as string
      ) as { userId: number; role: string };

      if (
        !Number.isInteger(p.userId) ||
        p.userId <= 0 ||
        !["CUSTOMER", "RESTAURANT", "RIDER"].includes(p.role)
      ) {
        return next(new Error("Unauthorized"));
      }

      socket.data.user = p;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    try {
      const { userId, role } = socket.data.user as {
        userId: number;
        role: string;
      };

      socket.join(`user:${userId}`);

      if (role === "RESTAURANT") {
        const restaurants = await prisma.restaurant.findMany({
          where: { ownerId: userId },
          select: { id: true },
        });

        for (const restaurant of restaurants) {
          await socket.join(`kitchen:${restaurant.id}`);
        }
      }

      if (role === "RIDER") {
        socket.join("riders");
      }
    } catch (error) {
      console.error("Socket room setup failed:", error);
      socket.disconnect(true);
    }
  });

  return io;
}

export function emitOrderUpdate(order: {
  id: number;
  status: string;
  customerId: number;
  restaurantId: number;
  riderId: number | null;
}) {
  if (!io) return;

  const payload = {
    orderId: order.id,
    status: order.status,
  };

  io.to(`user:${order.customerId}`).emit("order:status", payload);

  io.to(`kitchen:${order.restaurantId}`).emit(
    "order:status",
    payload
  );

  if (order.status === "READY") {
    io.to("riders").emit("order:ready", payload);
  }

  if (order.riderId) {
    io.to(`user:${order.riderId}`).emit("order:status", payload);
  }
}
