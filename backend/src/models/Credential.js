import mongoose from 'mongoose';

const credentialSchema = new mongoose.Schema(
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
      maxlength: 100
    },
    provider: {
      type: String,
      enum: ['telegram', 'gemini', 'serper', 'serpapi', 'jsearch', 'http_header', 'webhook', 'custom'],
      required: true
    },
    encryptedData: {
      type: String,
      required: true,
      select: false
    },
    iv: {
      type: String,
      required: true,
      select: false
    },
    authTag: {
      type: String,
      required: true,
      select: false
    },
    maskedPreview: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    lastUsedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

credentialSchema.index({ owner: 1, provider: 1, createdAt: -1 });
credentialSchema.index({ owner: 1, name: 1 }, { unique: true });

const Credential = mongoose.model('Credential', credentialSchema);

export default Credential;
