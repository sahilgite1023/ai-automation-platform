import mongoose from 'mongoose';

const memoryEntrySchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant', 'summary'],
      required: true
    },
    content: {
      type: String,
      required: true,
      maxlength: 8000
    },
    executionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Execution',
      default: null
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const agentMemorySchema = new mongoose.Schema(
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
      default: null
    },
    memoryKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    entries: {
      type: [memoryEntrySchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

agentMemorySchema.index({ owner: 1, memoryKey: 1 }, { unique: true });

const AgentMemory = mongoose.model('AgentMemory', agentMemorySchema);

export default AgentMemory;
