
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import authRoutes from "./routes/auth.routes";
import restaurantsRoutes from "./routes/restaurants.routes";
import ordersRoutes from "./routes/orders.routes";
import { paymentWebhook } from "./controllers/webhook.controller";
import { generalLimiter, authLimiter } from "./middleware/rateLimit";
import { requestLogger } from "./middleware/logger";
import swaggerUi from "swagger-ui-express";
import fs from "fs";
import path from "path";
import YAML from "yaml";

const app = express();

const secureHeaders = helmet();
const docsHeaders = helmet({
  contentSecurityPolicy: false,
});

app.use((req, res, next) => {
  const isApiDocs =
    req.path === "/api-docs" || req.path.startsWith("/api-docs/");

  if (isApiDocs) {
    return docsHeaders(req, res, next);
  }

  return secureHeaders(req, res, next);
});

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);

app.use(
  express.json({
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
    },
  })
);

app.use(cookieParser());
app.use(generalLimiter);
app.use(requestLogger);

const spec = YAML.parse(
  fs.readFileSync(path.join(process.cwd(), "openapi.yaml"), "utf8")
);

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(spec));

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.post("/api/webhooks/payment", paymentWebhook);

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/restaurants", restaurantsRoutes);
app.use("/api/orders", ordersRoutes);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
);

export default app;
