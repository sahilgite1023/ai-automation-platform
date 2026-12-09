import mongoose from "mongoose";
import Workflow from "../models/Workflow.js";
import { executeWorkflow } from "../services/workflowEngine.js";
import Execution from "../models/Execution.js";


export const createWorkflow = async (req, res) => {
    try {
        const { name, description = "" } = req.body || {};

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Workflow name is required"
            });
        }

        if (typeof description !== "string") {
            return res.status(400).json({
                message: "Invalid description"
            });
        }

        const workflow = await Workflow.create({
            name,
            description,
            owner: req.user._id
        });

        return res.status(201).json({
            message: "Workflow created successfully",
            workflow
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


export const getWorkflows = async (req, res) => {
    try {
        const workflows = await Workflow.find({
            owner: req.user._id
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            count: workflows.length,
            workflows
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

export const getWorkflowById = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate workflow ID
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }

        // Find workflow belonging to logged-in user
        const workflow = await Workflow.findOne({
            _id: id,
            owner: req.user._id
        });

        if (!workflow) {
            return res.status(404).json({
                message: "Workflow not found"
            });
        }

        return res.status(200).json({
            workflow
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


export const updateWorkflow = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            name,
            description = "",
            nodes,
            edges
        } = req.body || {};

        // Validate workflow ID
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }

        // Validate name
        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Workflow name is required"
            });
        }

        // Validate description
        if (typeof description !== "string") {
            return res.status(400).json({
                message: "Invalid description"
            });
        }

        // Validate nodes and edges
        if (!Array.isArray(nodes) || !Array.isArray(edges)) {
            return res.status(400).json({
                message: "Nodes and edges must be arrays"
            });
        }

        // Update workflow
        const workflow = await Workflow.findOneAndUpdate(
            {
                _id: id,
                owner: req.user._id
            },
            {
                $set: {
                    name,
                    description,
                    nodes,
                    edges
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        // Check whether workflow exists
        if (!workflow) {
            return res.status(404).json({
                message: "Workflow not found"
            });
        }

        return res.status(200).json({
            message: "Workflow updated successfully",
            workflow
        });

    } catch (error) {
        if (
            error.name === "ValidationError" ||
            error.name === "CastError"
        ) {
            return res.status(400).json({
                message: "Invalid workflow data"
            });
        }

        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


export const deleteWorkflow = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate workflow ID
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }

        // Find and delete workflow
        const workflow = await Workflow.findOneAndDelete({
            _id: id,
            owner: req.user._id
        });

        if (!workflow) {
            return res.status(404).json({
                message: "Workflow not found"
            });
        }

        return res.status(200).json({
            message: "Workflow deleted successfully"
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};


export const runWorkflow = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate workflow ID
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }

        // Find workflow
        const workflow = await Workflow.findOne({
            _id: id,
            owner: req.user._id
        });

        if (!workflow) {
            return res.status(404).json({
                message: "Workflow not found"
            });
        }

        if (workflow.nodes.length === 0) {
            return res.status(400).json({
                message: "Workflow has no nodes"
            });
        }

        // Create execution record
        const execution = await Execution.create({
            workflow: workflow._id,
            owner: req.user._id,
            status: "running"
        });

        const startTime = Date.now();

        let results;

        try {
            // Execute workflow
            results = await executeWorkflow(
                workflow.nodes,
                workflow.edges
            );

        } catch (error) {
            console.error(error);

            const validationErrors = [
                "Invalid edge connection",
                "Workflow contains a circular dependency",
                "Invalid sequential workflow",
                "Disconnected or branching workflow",
                "Unsupported URL or HTTP method"
            ];

            const isValidationError =
                validationErrors.includes(error.message) ||
                error.message.startsWith("Unsupported node type:");

            // Update failed execution
            execution.status = "failed";
            execution.error = isValidationError
                ? error.message
                : "Workflow execution failed";

            execution.duration = Date.now() - startTime;
            execution.finishedAt = new Date();

            await execution.save();

            return res.status(isValidationError ? 400 : 500).json({
                message: execution.error,
                status: "failed",
                executionId: execution._id
            });
        }

        // Update successful execution
        execution.status = "success";
        execution.results = results;
        execution.duration = Date.now() - startTime;
        execution.finishedAt = new Date();

        await execution.save();

        return res.status(200).json({
            message: "Workflow executed successfully",
            executionId: execution._id,
            workflowId: workflow._id,
            status: execution.status,
            duration: execution.duration,
            totalNodes: results.length,
            results
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};