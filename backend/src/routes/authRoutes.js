import express from "express";

import {
    registerUser,
    loginUser,
    getMe,
    adminAccess
} from "../controllers/authController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", protect, getMe);

router.get(
    "/admin",
    protect,
    authorize("admin"),
    adminAccess
);

export default router;