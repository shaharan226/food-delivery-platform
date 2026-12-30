
import "dotenv/config";
import { createServer } from "http";
import app from "./app";
import { initSocket } from "./socket";

const PORT = Number(process.env.PORT) || 5001;

const httpServer = createServer(app);

// Attach Socket.IO to the same HTTP server
initSocket(httpServer);

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("Socket.IO server initialized");
});
