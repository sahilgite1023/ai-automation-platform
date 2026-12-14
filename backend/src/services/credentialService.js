import mongoose from 'mongoose';
import Credential from '../models/Credential.js';
import { buildMaskedPreview, decryptSecret, encryptSecret } from '../utils/encryption.js';
import { NotFoundError, ValidationError } from '../utils/errors.js';

const SUPPORTED_PROVIDERS = ['telegram', 'gemini', 'serper', 'serpapi', 'jsearch', 'http_header', 'webhook', 'custom'];

const validateProviderData = (provider, data) => {
  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    throw new ValidationError(`Unsupported credential provider: ${provider}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ValidationError('Credential secret data must be an object');
  }

  if (provider === 'telegram') {
    if (typeof data.botToken !== 'string' || !data.botToken.trim()) {
      throw new ValidationError('Telegram credential requires a valid botToken');
    }
    if (typeof data.chatId !== 'string' && typeof data.chatId !== 'number') {
      throw new ValidationError('Telegram credential requires a valid chatId');
    }
    if (!String(data.chatId).trim()) {
      throw new ValidationError('Telegram credential requires a valid chatId');
    }
  } else if (['gemini', 'serper', 'serpapi', 'jsearch'].includes(provider)) {
    if (typeof data.apiKey !== 'string' || !data.apiKey.trim()) {
      throw new ValidationError(`${provider} credential requires a valid apiKey`);
    }
  }
};

export const createUserCredential = async ({ ownerId, name, provider, data }) => {
  if (typeof name !== 'string' || !name.trim()) {
    throw new ValidationError('Credential name is required');
  }

  validateProviderData(provider, data);

  const encrypted = encryptSecret(data);
  const maskedPreview = buildMaskedPreview(data);

  const cred = await Credential.create({
    owner: ownerId,
    name: name.trim(),
    provider,
    encryptedData: encrypted.encryptedData,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    maskedPreview
  });

  return {
    _id: cred._id,
    name: cred.name,
    provider: cred.provider,
    maskedPreview: cred.maskedPreview,
    lastUsedAt: cred.lastUsedAt,
    createdAt: cred.createdAt,
    updatedAt: cred.updatedAt
  };
};

export const listUserCredentials = async ({ ownerId, provider = null, page = 1, limit = 20 }) => {
  const filter = { owner: ownerId };
  if (provider && SUPPORTED_PROVIDERS.includes(provider)) {
    filter.provider = provider;
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [credentials, total] = await Promise.all([
    Credential.find(filter)
      .select('-encryptedData -iv -authTag')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Credential.countDocuments(filter)
  ]);

  return {
    credentials,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit)
    }
  };
};

export const deleteUserCredential = async ({ ownerId, credentialId }) => {
  if (!mongoose.isObjectIdOrHexString(credentialId)) {
    throw new ValidationError('Invalid credential ID');
  }

  const deleted = await Credential.findOneAndDelete({
    _id: credentialId,
    owner: ownerId
  });

  if (!deleted) {
    throw new NotFoundError('Credential not found');
  }

  return true;
};

/**
 * Resolves and decrypts a user's credential strictly for internal execution.
 * Never returns decrypted fields in API responses or logs.
 */
export const resolveDecryptedCredential = async ({ ownerId, provider, credentialId = null }) => {
  if (!ownerId) return null;

  const query = { owner: ownerId, provider };
  if (credentialId) {
    if (!mongoose.isObjectIdOrHexString(credentialId)) {
      throw new ValidationError('Invalid credential ID');
    }
    query._id = credentialId;
  }

  const cred = await Credential.findOne(query)
    .select('+encryptedData +iv +authTag')
    .sort({ createdAt: -1 });

  if (!cred) {
    if (credentialId) {
      throw new NotFoundError('Requested credential not found or unauthorized');
    }
    return null;
  }

  cred.lastUsedAt = new Date();
  await cred.save().catch(() => {});

  return decryptSecret({
    encryptedData: cred.encryptedData,
    iv: cred.iv,
    authTag: cred.authTag
  });
};
