import mongoose from 'mongoose';

const mcpToolSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    inputSchema: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { _id: false }
);

const mcpExecutionLogSchema = new mongoose.Schema(
  {
    toolName: { type: String, required: true },
    status: { type: String, enum: ['success', 'error', 'denied'], required: true },
    durationMs: { type: Number, default: 0 },
    error: { type: String, default: null },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const mcpServerSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    transport: {
      type: String,
      enum: ['builtin_demo', 'http_sse'],
      required: true
    },
    endpointUrl: {
      type: String,
      default: ''
    },
    allowedTools: {
      type: [String],
      default: []
    },
    trusted: {
      type: Boolean,
      default: true
    },
    status: {
      type: String,
      enum: ['disconnected', 'connected', 'error'],
      default: 'disconnected'
    },
    lastError: {
      type: String,
      default: null
    },
    discoveredTools: {
      type: [mcpToolSchema],
      default: []
    },
    lastConnectedAt: {
      type: Date,
      default: null
    },
    executionLogs: {
      type: [mcpExecutionLogSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

mcpServerSchema.index({ owner: 1, name: 1 }, { unique: true });

const McpServer = mongoose.model('McpServer', mcpServerSchema);

export default McpServer;
