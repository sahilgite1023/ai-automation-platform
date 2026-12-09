import Workflow from "../models/Workflow.js";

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