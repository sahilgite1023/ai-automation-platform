import express from "express";

import { createWorkflow } from "../controllers/workflowController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, createWorkflow);

export default router;