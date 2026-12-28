import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.middleware";
import { placeOrder, myOrders } from "../controllers/orders.controller";
import { updateStatus, kitchenOrders, readyOrders } from "../controllers/orderStatus.controller";

const router = Router();
router.use(requireAuth);
router.post("/", requireRole("CUSTOMER"), placeOrder);
router.get("/mine", requireRole("CUSTOMER"), myOrders);
router.get("/kitchen", requireRole("RESTAURANT"), kitchenOrders);
router.get("/ready", requireRole("RIDER"), readyOrders);
router.patch("/:id/status", requireRole("RESTAURANT", "RIDER"), updateStatus);

export default router;