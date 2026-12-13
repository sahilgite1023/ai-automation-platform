import mongoose from 'mongoose';

export const SUPPORTED_NODE_TYPES = [
  'manualTrigger',
  'scheduleTrigger',
  'webhookTrigger',
  'httpRequest',
  'aiAgent',
  'autonomousAgent',
  'condition',
  'dataTransform',
  'filter',
  'delay',
  'humanApproval',
  'mcpTool',
  'telegram'
];

const nodeSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: SUPPORTED_NODE_TYPES,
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
    },
    targetHandle: {
      type: String,
      default: null
    }
  },
  {
    _id: false
  }
);

const scheduleSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    cronExpression: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },
    lastRunAt: { type: Date, default: null },
    nextRunAt: { type: Date, default: null }
  },
  { _id: false }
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
      default: ''
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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
    },
    schedule: {
      type: scheduleSchema,
      default: () => ({})
    },
    webhookToken: {
      type: String,
      default: null,
      select: false
    },
    tags: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

workflowSchema.index({ owner: 1, createdAt: -1 });
workflowSchema.index({ owner: 1, isActive: 1 });
workflowSchema.index({ isActive: 1, 'schedule.enabled': 1 });

const Workflow = mongoose.model('Workflow', workflowSchema);

export default Workflow;
