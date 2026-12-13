import mongoose from 'mongoose';

const auditEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['created', 'approved', 'rejected', 'expired', 'resumed', 'failed'],
      required: true
    },
    actorType: {
      type: String,
      enum: ['user', 'system', 'workflow'],
      required: true
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    comment: {
      type: String,
      default: ''
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const approvalRequestSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    workflow: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      required: true
    },
    execution: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Execution',
      required: true
    },
    nodeId: {
      type: String,
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    description: {
      type: String,
      default: '',
      maxlength: 2000
    },
    actionType: {
      type: String,
      required: true,
      trim: true
    },
    requestedBy: {
      type: String,
      enum: ['workflow_node', 'autonomous_agent'],
      default: 'workflow_node'
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'expired', 'executed'],
      default: 'pending',
      index: true
    },
    decisionComment: {
      type: String,
      default: ''
    },
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    decidedAt: {
      type: Date,
      default: null
    },
    expiresAt: {
      type: Date,
      required: true
    },
    executionResult: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    auditLog: {
      type: [auditEntrySchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

approvalRequestSchema.index({ owner: 1, status: 1, createdAt: -1 });
approvalRequestSchema.index({ execution: 1, nodeId: 1 });

const ApprovalRequest = mongoose.model('ApprovalRequest', approvalRequestSchema);

export default ApprovalRequest;
