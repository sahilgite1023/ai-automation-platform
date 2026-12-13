import dns from 'node:dns/promises';
import net from 'node:net';
import { ValidationError } from './errors.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
  '0.0.0.0',
  '::1'
]);

/**
 * Checks whether an IPv4 address falls into a private, loopback, link-local, or reserved CIDR.
 */
export const isPrivateIPv4 = (ip) => {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = parts;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // multicast & reserved

  return false;
};

/**
 * Checks whether an IPv6 address (or IPv4-mapped IPv6) is private/loopback/link-local.
 */
export const isPrivateIPv6 = (ip) => {
  const normalized = ip.toLowerCase().split('%')[0];

  if (normalized === '::' || normalized === '::1') return true;

  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mappedV4)) {
      return isPrivateIPv4(mappedV4);
    }
  }

  // Unique local fc00::/7 (fc.. or fd..)
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  // Link-local fe80::/10
  if (/^fe[89ab]/.test(normalized)) return true;
  // Multicast ff00::/8
  if (normalized.startsWith('ff')) return true;

  return false;
};

export const isPrivateIP = (ip) => {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIPv4(ip);
  if (version === 6) return isPrivateIPv6(ip);
  return true;
};

/**
 * Validates an outbound HTTP(S) URL and guards against SSRF via DNS/IP checks.
 */
export const validateExternalUrl = async (rawUrl, options = {}) => {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new ValidationError('A valid URL is required');
  }

  if (rawUrl.length > 2048) {
    throw new ValidationError('URL exceeds maximum length');
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ValidationError('Invalid URL format');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new ValidationError('Only HTTP and HTTPS protocols are allowed');
  }

  if (parsed.username || parsed.password) {
    throw new ValidationError('URLs with embedded credentials are not allowed');
  }

  const hostname = parsed.hostname.toLowerCase();

  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new ValidationError('Access to internal or restricted hostnames is denied');
  }

  if (options.allowedDomains && Array.isArray(options.allowedDomains) && options.allowedDomains.length > 0) {
    const allowed = options.allowedDomains.some(
      (domain) => hostname === domain.toLowerCase() || hostname.endsWith(`.${domain.toLowerCase()}`)
    );
    if (!allowed) {
      throw new ValidationError(`Domain "${hostname}" is not in the allowed destinations list`);
    }
  }

  if (net.isIP(hostname)) {
    if (isPrivateIP(hostname)) {
      throw new ValidationError('Access to private or loopback IP addresses is denied');
    }
    return parsed;
  }

  let records;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new ValidationError(`Unable to resolve hostname: ${hostname}`);
  }

  if (!Array.isArray(records) || records.length === 0) {
    throw new ValidationError(`Hostname resolved to no addresses: ${hostname}`);
  }

  for (const record of records) {
    if (isPrivateIP(record.address)) {
      throw new ValidationError('Access to private or internal network targets is denied');
    }
  }

  return parsed;
};

/**
 * Reads a fetch Response body safely with a hard byte limit.
 */
export const readLimitedResponseText = async (response, maxBytes = 512 * 1024) => {
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new ValidationError(`Response body exceeds maximum allowed size (${maxBytes} bytes)`);
  }

  if (!response.body) {
    return '';
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new ValidationError(`Response body exceeds maximum allowed size (${maxBytes} bytes)`);
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(merged);
};

/**
 * Executes a validated outbound HTTP request with SSRF protection, timeout, and size limits.
 */
export const safeFetch = async (rawUrl, options = {}) => {
  const {
    method = 'GET',
    headers = {},
    body = undefined,
    timeoutMs = 10000,
    maxBytes = 512 * 1024,
    allowedDomains = []
  } = options;

  const upperMethod = String(method).toUpperCase();
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].includes(upperMethod)) {
    throw new ValidationError(`Unsupported HTTP method: ${upperMethod}`);
  }

  const parsed = await validateExternalUrl(rawUrl, { allowedDomains });

  const clampedTimeout = Math.min(Math.max(Number(timeoutMs) || 10000, 1000), 15000);

  const sanitizedHeaders = {};
  if (headers && typeof headers === 'object' && !Array.isArray(headers)) {
    for (const [k, v] of Object.entries(headers)) {
      if (typeof k === 'string' && typeof v === 'string' && k.toLowerCase() !== 'host') {
        sanitizedHeaders[k] = v;
      }
    }
  }

  const fetchOptions = {
    method: upperMethod,
    headers: sanitizedHeaders,
    signal: AbortSignal.timeout(clampedTimeout),
    redirect: 'error'
  };

  if (body !== undefined && !['GET', 'HEAD'].includes(upperMethod)) {
    fetchOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
    if (!sanitizedHeaders['Content-Type'] && !sanitizedHeaders['content-type']) {
      sanitizedHeaders['Content-Type'] = 'application/json';
    }
  }

  const response = await fetch(parsed.toString(), fetchOptions);
  const text = await readLimitedResponseText(response, maxBytes);

  let parsedBody = text;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json') && text.trim()) {
    try {
      parsedBody = JSON.parse(text);
    } catch {
      parsedBody = text;
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    headers: Object.fromEntries(response.headers.entries()),
    data: parsedBody
  };
};
