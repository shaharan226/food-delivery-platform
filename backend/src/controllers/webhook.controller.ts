
import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import prisma from "../prisma";

export async function paymentWebhook(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const secret = process.env.WEBHOOK_SECRET;
    const signature = req.headers["x-signature"] as string | undefined;
    const raw = (req as Request & { rawBody?: Buffer }).rawBody;

    if (!secret || !signature || !raw) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(raw)
      .digest("hex");

    const signatureBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expected, "hex");

    const validSignature =
      signatureBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(signatureBuffer, expectedBuffer);

    if (!validSignature) {
      return res.status(401).json({ error: "Invalid signature" });
    }

    const { orderId, status } = req.body as {
      orderId?: number;
      status?: string;
    };

    if (
      !Number.isSafeInteger(orderId) ||
      (orderId as number) <= 0 ||
      status !== "paid"
    ) {
      return res.status(400).json({ error: "Invalid payload" });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });

    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    await prisma.order.update({
      where: { id: orderId },
      data: { paymentPaid: true },
    });

    return res.status(200).json({ received: true });
  } catch (error) {
    next(error);
  }
}
