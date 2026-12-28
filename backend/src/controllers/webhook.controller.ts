import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import prisma from "../prisma";

export async function paymentWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const secret = process.env.WEBHOOK_SECRET as string;
    const signature = req.headers["x-signature"] as string | undefined;
    const raw = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!secret || !signature || !raw) return res.status(401).json({ error: "Unauthorized" });

    const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    const ok =
      signature.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    if (!ok) return res.status(401).json({ error: "Invalid signature" });

    const { orderId, status } = req.body as { orderId?: number; status?: string };
    if (!Number.isInteger(orderId) || status !== "paid") return res.status(400).json({ error: "Invalid payload" });

    await prisma.order.update({ where: { id: orderId }, data: { paymentPaid: true } });
    res.status(200).json({ received: true });
  } catch (e) {
    next(e);
  }
}