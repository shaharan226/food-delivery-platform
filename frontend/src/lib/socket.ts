import { io, Socket } from "socket.io-client";
import { getToken } from "./api";

export function connectSocket(): Socket {
  return io(process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001", {
    auth: { token: getToken() },
  });
}