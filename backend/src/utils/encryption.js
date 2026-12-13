import crypto from 'node:crypto';
import { ValidationError } from './errors.js';

const getEncryptionKey = () => {
  const rawKey = process.env.CREDENTIAL_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!rawKey) {
    throw new Error('CREDENTIAL_ENCRYPTION_KEY is missing');
  }
  return crypto.createHash('sha256').update(rawKey).digest();
};

/**
 * Encrypts a JSON-serializable credential secret object using AES-256-GCM.
 */
export const encryptSecret = (secretObj) => {
  if (!secretObj || typeof secretObj !== 'object' || Array.isArray(secretObj)) {
    throw new ValidationError('Credential data must be a JSON object');
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const plaintext = JSON.stringify(secretObj);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedData: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64')
  };
};

/**
 * Decrypts a stored credential back into its plain object. Never send this in API responses or logs.
 */
export const decryptSecret = ({ encryptedData, iv, authTag }) => {
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedData, 'base64')),
    decipher.final()
  ]);

  return JSON.parse(decrypted.toString('utf8'));
};

export const maskSecretValue = (val) => {
  if (typeof val !== 'string' || !val) return '****';
  if (val.length <= 6) return '*'.repeat(val.length);
  return `${val.slice(0, 3)}${'*'.repeat(Math.min(10, val.length - 6))}${val.slice(-3)}`;
};

export const buildMaskedPreview = (secretObj) => {
  const preview = {};
  if (!secretObj || typeof secretObj !== 'object') return preview;
  for (const [k, v] of Object.entries(secretObj)) {
    if (k.toLowerCase().includes('chatid') || k.toLowerCase() === 'chat_id') {
      preview[k] = String(v);
    } else {
      preview[k] = maskSecretValue(String(v ?? ''));
    }
  }
  return preview;
};
