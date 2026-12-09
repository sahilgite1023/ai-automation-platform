import mongoose from "mongoose";

const executionSchema = new mongoose.Schema(
    {
        workflow: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workflow",
            required: true,
            index: true
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        status: {
            type: String,
            enum: ["running", "success", "failed"],
            default: "running"
        },

        results: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },

        error: {
            type: String,
            default: null
        },

        duration: {
            type: Number,
            default: 0
        },

        startedAt: {
            type: Date,
            default: Date.now
        },

        finishedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

const Execution = mongoose.model(
    "Execution",
    executionSchema
);

export default Execution;