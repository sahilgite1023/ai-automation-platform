import mongoose from 'mongoose';

const executionSchema = new mongoose.Schema(
  {
    workflow: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      required: true,
      index: true
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ['queued', 'running', 'waiting_approval', 'success', 'failed', 'cancelled'],
      default: 'running'
    },
    triggerType: {
      type: String,
      enum: ['manual', 'schedule', 'webhook', 'subworkflow', 'resume'],
      default: 'manual'
    },
    triggerPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    executionMode: {
      type: String,
      enum: ['sync', 'queue'],
      default: 'sync'
    },
    jobId: {
      type: String,
      default: null
    },
    results: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    progress: {
      totalNodes: { type: Number, default: 0 },
      completedNodes: { type: Number, default: 0 },
      skippedNodes: { type: Number, default: 0 },
      failedNodes: { type: Number, default: 0 },
      percentage: { type: Number, default: 0 },
      currentNodeId: { type: String, default: null }
    },
    nodeStates: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      select: false
    },
    pausedNodeId: {
      type: String,
      default: null
    },
    approvalRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ApprovalRequest',
      default: null
    },
    tokenUsage: {
      inputTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
      thoughtTokens: { type: Number, default: 0 },
      toolUseTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 }
    },
    cancelRequested: {
      type: Boolean,
      default: false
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

executionSchema.index({ workflow: 1, createdAt: -1 });
executionSchema.index({ owner: 1, createdAt: -1 });
executionSchema.index({ owner: 1, status: 1 });

const Execution = mongoose.model('Execution', executionSchema);

export default Execution;
