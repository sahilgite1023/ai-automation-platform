import mongoose from "mongoose";
import Execution from "../models/Execution.js";
import Workflow from "../models/Workflow.js";

export const getExecutions = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: "Invalid workflow ID"
            });
        }

        // Verify workflow ownership
        const workflow = await Workflow.findOne({
            _id: id,
            owner: req.user._id
        });

        if (!workflow) {
            return res.status(404).json({
                message: "Workflow not found"
            });
        }

        // Retrieve execution history
        const executions = await Execution.find({
            workflow: id,
            owner: req.user._id
        })
            .select("-results")
            .sort({ createdAt: -1, _id: -1 })
            .limit(50);

        return res.status(200).json({
            count: executions.length,
            executions
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};



export const getExecutionById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: "Invalid execution ID"
            });
        }

        const execution = await Execution.findOne({
            _id: id,
            owner: req.user._id
        });

        if (!execution) {
            return res.status(404).json({
                message: "Execution not found"
            });
        }

        return res.status(200).json({
            execution
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};