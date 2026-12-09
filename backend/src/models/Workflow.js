import mongoose from "mongoose";

const nodeSchema = new mongoose.Schema(
    {
        id: {
            type: String,
            required: true
        },
        type: {
            type: String,
            enum: [
                "manualTrigger",
                "httpRequest",
                "aiAgent",
                "condition",
                "telegram"
            ],
            required: true
        },
        position: {
            x: {
                type: Number,
                default: 0
            },
            y: {
                type: Number,
                default: 0
            }
        },
        data: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({})
        }
    },
    {
        _id: false
    }
);

const edgeSchema = new mongoose.Schema(
    {
        id: {
            type: String,
            required: true
        },
        source: {
            type: String,
            required: true
        },
        target: {
            type: String,
            required: true
        },
        sourceHandle: {
            type: String,
            default: null
        }
    },
    {
        _id: false
    }
);

const workflowSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            trim: true,
            default: ""
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        nodes: {
            type: [nodeSchema],
            default: []
        },
        edges: {
            type: [edgeSchema],
            default: []
        },
        isActive: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

const Workflow = mongoose.model(
    "Workflow",
    workflowSchema
);

export default Workflow;