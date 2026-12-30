import { Router } from "express";
import {
  register,
  login,
  refresh,
  logout,
} from "../controllers/auth.controller";
import { verifyOrigin } from "../middleware/verifyOrigin";

const router = Router();

router.post("/register", register);
router.post("/login", verifyOrigin, login);
router.post("/refresh", verifyOrigin, refresh);
router.post("/logout", verifyOrigin, logout);

export default router;