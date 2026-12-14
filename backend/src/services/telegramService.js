import { ValidationError } from '../utils/errors.js';

export const TELEGRAM_MAX_LENGTH = 4096;

/**
 * Fits a long text message into Telegram's 4096-character limit without cutting URLs or lines in half.
 * Packs as many complete double-newline entries (or single lines) as possible.
 */
export const fitTelegramMessage = (message, maxLen = TELEGRAM_MAX_LENGTH) => {
  const trimmed = String(message || '').trim();
  if (trimmed.length <= maxLen) {
    return { text: trimmed, truncated: false };
  }

  const footer = '\n\n...(more items omitted to fit Telegram limit)';
  const budget = maxLen - footer.length;

  // Prefer splitting on entry boundaries (\n\n) so title + URL pairs stay together
  const blocks = trimmed.split(/\n{2,}/);
  let packed = '';

  for (const block of blocks) {
    const candidate = packed ? `${packed}\n\n${block}` : block;
    if (candidate.length <= budget) {
      packed = candidate;
    } else {
      break;
    }
  }

  // Fallback to single-line boundaries if the first block itself exceeded budget
  if (!packed) {
    const lines = trimmed.split(/\r?\n/);
    for (const line of lines) {
      const candidate = packed ? `${packed}\n${line}` : line;
      if (candidate.length <= budget) {
        packed = candidate;
      } else {
        break;
      }
    }
  }

  if (!packed) {
    packed = trimmed.slice(0, budget);
  }

  return {
    text: `${packed}${footer}`,
    truncated: true
  };
};

export const sendTelegramMessage = async (message, credentials = {}, options = {}) => {
  const token = credentials.botToken || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = credentials.chatId || process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    throw new ValidationError('Telegram credentials are missing');
  }

  if (typeof message !== 'string' || !message.trim()) {
    throw new ValidationError('Telegram message is required');
  }

  let finalText = message.trim();
  let truncated = false;

  if (finalText.length > TELEGRAM_MAX_LENGTH) {
    if (options.fitToLimit) {
      const fitted = fitTelegramMessage(finalText, TELEGRAM_MAX_LENGTH);
      finalText = fitted.text;
      truncated = fitted.truncated;
    } else {
      throw new ValidationError('Telegram message is too long');
    }
  }

  let response;

  try {
    response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: finalText,
          disable_web_page_preview: options.disableWebPagePreview ?? true
        }),
        signal: AbortSignal.timeout(10000),
        redirect: 'error'
      }
    );
  } catch {
    throw new Error('Telegram connection failed');
  }

  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error('Telegram message delivery failed');
  }

  return {
    success: true,
    messageId: data.result.message_id,
    message: data.result.text,
    truncated,
    characterCount: finalText.length
  };
};
