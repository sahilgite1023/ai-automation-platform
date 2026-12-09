import express from "express";

import {
    getExecutionById
} from "../controllers/executionController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/:id", protect, getExecutionById);

export default router;