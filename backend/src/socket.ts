import { Server as HttpServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";

let io: Server | null = null;

export function initSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.FRONTEND_URL || "http://localhost:3000", credentials: true },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error("Unauthorized"));
    try {
      const p = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: number; role: string };
      socket.data.user = p;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const { userId, role } = socket.data.user;
    socket.join(`user:${userId}`);
    if (role === "RESTAURANT") socket.join("kitchens");
    if (role === "RIDER") socket.join("riders");
  });

  return io;
}

export function emitOrderUpdate(order: { id: number; status: string; customerId: number; riderId: number | null }) {
  if (!io) return;
  const payload = { orderId: order.id, status: order.status };
  io.to(`user:${order.customerId}`).emit("order:status", payload);
  io.to("kitchens").emit("order:status", payload);
  if (order.status === "READY") io.to("riders").emit("order:ready", payload);
  if (order.riderId) io.to(`user:${order.riderId}`).emit("order:status", payload);
}