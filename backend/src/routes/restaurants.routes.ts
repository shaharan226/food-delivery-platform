import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.middleware";
import {
  createRestaurant, listRestaurants, getMenu, addMenuItem, updateMenuItem, deleteMenuItem,
} from "../controllers/restaurants.controller";

const router = Router();
router.use(requireAuth);
router.get("/", listRestaurants);
router.post("/", requireRole("RESTAURANT"), createRestaurant);
router.get("/:id/menu", getMenu);
router.post("/:id/menu", requireRole("RESTAURANT"), addMenuItem);
router.put("/menu/:itemId", requireRole("RESTAURANT"), updateMenuItem);
router.delete("/menu/:itemId", requireRole("RESTAURANT"), deleteMenuItem);

export default router;