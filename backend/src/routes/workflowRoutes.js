import express from "express";
import { getExecutions } from "../controllers/executionController.js";

import {
    createWorkflow,
    getWorkflows,
    getWorkflowById,
    updateWorkflow,
    deleteWorkflow,
    runWorkflow
} from "../controllers/workflowController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, createWorkflow);
router.get("/", protect, getWorkflows);
router.get("/:id", protect, getWorkflowById);
router.put("/:id", protect, updateWorkflow);
router.delete("/:id", protect, deleteWorkflow);

router.post("/:id/execute", protect, runWorkflow);
router.get("/:id/executions", protect, getExecutions);

export default router;