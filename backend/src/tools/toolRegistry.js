import { ValidationError } from '../utils/errors.js';
import { safeFetch, validateExternalUrl } from '../utils/urlSecurity.js';

const registry = new Map();

/**
 * Registers a tool in the central Tool Registry.
 * Allows adding new tools without changing the core agent loop.
 */
export const registerTool = (definition, handler, meta = {}) => {
  if (!definition || typeof definition.name !== 'string' || !definition.name.trim()) {
    throw new Error('Tool definition requires a valid name');
  }
  if (typeof handler !== 'function') {
    throw new Error(`Tool "${definition.name}" requires a handler function`);
  }

  const entry = {
    definition: {
      type: 'function',
      name: definition.name,
      description: definition.description || '',
      parameters: definition.parameters || { type: 'object', properties: {} }
    },
    handler,
    meta: {
      category: meta.category || 'general',
      restricted: Boolean(meta.restricted),
      requiresApproval: Boolean(meta.requiresApproval),
      permittedByDefault: meta.permittedByDefault !== undefined ? Boolean(meta.permittedByDefault) : !meta.restricted
    }
  };

  registry.set(definition.name, entry);
  return entry;
};

const validateNumbers = (a, b) => {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new ValidationError('Invalid tool arguments');
  }
};

const getNestedValue = (obj, path) => {
  if (typeof path !== 'string' || !path.trim()) return undefined;
  const segments = path.split('.');
  let current = obj;
  for (const key of segments) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      throw new ValidationError('Unsafe property path');
    }
    if (current === null || typeof current !== 'object' || !Object.hasOwn(current, key)) {
      return undefined;
    }
    current = current[key];
  }
  return current;
};

// -------------------- Math Tools --------------------

registerTool(
  {
    name: 'add_numbers',
    description: 'Adds two numbers',
    parameters: {
      type: 'object',
      properties: {
        a: { type: 'number' },
        b: { type: 'number' }
      },
      required: ['a', 'b']
    }
  },
  ({ a, b }) => {
    validateNumbers(a, b);
    return { result: a + b };
  },
  { category: 'math' }
);

registerTool(
  {
    name: 'multiply_numbers',
    description: 'Multiplies two numbers',
    parameters: {
      type: 'object',
      properties: {
        a: { type: 'number' },
        b: { type: 'number' }
      },
      required: ['a', 'b']
    }
  },
  ({ a, b }) => {
    validateNumbers(a, b);
    return { result: a * b };
  },
  { category: 'math' }
);

registerTool(
  {
    name: 'subtract_numbers',
    description: 'Subtracts the second number from the first number',
    parameters: {
      type: 'object',
      properties: {
        a: { type: 'number' },
        b: { type: 'number' }
      },
      required: ['a', 'b']
    }
  },
  ({ a, b }) => {
    validateNumbers(a, b);
    return { result: a - b };
  },
  { category: 'math' }
);

registerTool(
  {
    name: 'divide_numbers',
    description: 'Divides the first number by the second non-zero number',
    parameters: {
      type: 'object',
      properties: {
        a: { type: 'number' },
        b: { type: 'number' }
      },
      required: ['a', 'b']
    }
  },
  ({ a, b }) => {
    validateNumbers(a, b);
    if (b === 0) {
      throw new ValidationError('Division by zero is not allowed');
    }
    return { result: a / b };
  },
  { category: 'math' }
);

registerTool(
  {
    name: 'calculate_statistics',
    description: 'Computes count, sum, average, min, max, and median for an array of numbers',
    parameters: {
      type: 'object',
      properties: {
        numbers: {
          type: 'array',
          items: { type: 'number' },
          description: 'Array of finite numbers'
        }
      },
      required: ['numbers']
    }
  },
  ({ numbers }) => {
    if (!Array.isArray(numbers) || numbers.length === 0 || numbers.length > 10000) {
      throw new ValidationError('numbers must be a non-empty array of up to 10000 numbers');
    }
    if (!numbers.every((n) => Number.isFinite(n))) {
      throw new ValidationError('All elements in numbers must be finite numbers');
    }
    const sorted = [...numbers].sort((x, y) => x - y);
    const sum = sorted.reduce((acc, n) => acc + n, 0);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    return {
      count: sorted.length,
      sum,
      average: sum / sorted.length,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      median
    };
  },
  { category: 'math' }
);

// -------------------- Date & Time Tools --------------------

registerTool(
  {
    name: 'get_current_datetime',
    description: 'Returns the current date and time in UTC (and optionally in an IANA timezone)',
    parameters: {
      type: 'object',
      properties: {
        timezone: {
          type: 'string',
          description: 'Optional IANA timezone name (e.g., UTC, America/New_York, Asia/Kolkata)'
        }
      }
    }
  },
  ({ timezone = 'UTC' } = {}) => {
    const now = new Date();
    const tz = typeof timezone === 'string' && timezone.trim() ? timezone.trim() : 'UTC';
    let formatted;
    try {
      formatted = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        dateStyle: 'full',
        timeStyle: 'long'
      }).format(now);
    } catch {
      throw new ValidationError(`Invalid timezone: ${tz}`);
    }
    return {
      datetime: now.toISOString(),
      unixMs: now.getTime(),
      timezone: tz,
      formatted
    };
  },
  { category: 'datetime' }
);

registerTool(
  {
    name: 'date_diff',
    description: 'Calculates the difference between two ISO date strings in milliseconds, seconds, minutes, hours, and days',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Start ISO date string' },
        endDate: { type: 'string', description: 'End ISO date string' }
      },
      required: ['startDate', 'endDate']
    }
  },
  ({ startDate, endDate }) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new ValidationError('Invalid date string provided');
    }
    const diffMs = end.getTime() - start.getTime();
    return {
      diffMs,
      diffSeconds: diffMs / 1000,
      diffMinutes: diffMs / 60000,
      diffHours: diffMs / 3600000,
      diffDays: diffMs / 86400000
    };
  },
  { category: 'datetime' }
);

// -------------------- HTTP & External Data Tools --------------------

registerTool(
  {
    name: 'fetch_posts',
    description: 'Fetches sample posts from an external API',
    parameters: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          description: 'Number of posts to return',
          minimum: 1,
          maximum: 20
        }
      },
      required: ['limit']
    }
  },
  async ({ limit }) => {
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      throw new ValidationError('Limit must be between 1 and 20');
    }

    const res = await safeFetch('https://jsonplaceholder.typicode.com/posts', {
      method: 'GET',
      timeoutMs: 10000,
      maxBytes: 512 * 1024
    });

    if (!res.ok) {
      throw new Error('Failed to fetch posts');
    }

    const posts = res.data;
    if (!Array.isArray(posts)) {
      throw new Error('Invalid API response');
    }

    const selectedPosts = posts.slice(0, limit);
    return {
      totalPosts: posts.length,
      returnedPosts: selectedPosts.length,
      posts: selectedPosts
    };
  },
  { category: 'http' }
);

registerTool(
  {
    name: 'http_get_json',
    description: 'Performs a safe, read-only HTTP GET request to a public HTTPS/HTTP API with SSRF and response-size protections',
    parameters: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Public HTTP or HTTPS URL to fetch'
        },
        headers: {
          type: 'object',
          description: 'Optional request headers'
        }
      },
      required: ['url']
    }
  },
  async ({ url, headers }, context = {}) => {
    const allowedDomains = Array.isArray(context.allowedHttpDomains)
      ? context.allowedHttpDomains
      : [];

    const res = await safeFetch(url, {
      method: 'GET',
      headers,
      timeoutMs: 10000,
      maxBytes: 256 * 1024,
      allowedDomains
    });

    return {
      status: res.status,
      ok: res.ok,
      data: res.data
    };
  },
  { category: 'http' }
);

const detectPortalFromUrl = (url = '', fallback = 'Web') => {
  const lower = String(url).toLowerCase();
  if (lower.includes('linkedin.com')) return 'LinkedIn';
  if (lower.includes('naukri.com')) return 'Naukri';
  if (lower.includes('wellfound.com')) return 'Wellfound';
  if (lower.includes('internshala.com')) return 'Internshala';
  if (lower.includes('glassdoor.')) return 'Glassdoor';
  if (lower.includes('indeed.')) return 'Indeed';
  return fallback;
};

const isGoogleGotoUrl = (rawUrl = '') => {
  const str = String(rawUrl || '').trim();
  if (!str) return false;
  if (/^CAES[A-Za-z0-9_-]{20,}$/.test(str)) return true;
  try {
    const parsed = new URL(str);
    return parsed.hostname.includes('google.') && parsed.pathname === '/goto';
  } catch {
    return false;
  }
};

export const unwrapSerperUrl = (rawUrl) => {
  const str = String(rawUrl || '').trim();
  if (!str) return '';
  if (/^CAES[A-Za-z0-9_-]{20,}$/.test(str)) {
    return `https://www.google.com/goto?url=${encodeURIComponent(str)}`;
  }
  try {
    const parsed = new URL(str);
    if (parsed.hostname.includes('google.') && parsed.pathname === '/goto') {
      const target = parsed.searchParams.get('url');
      // Only unwrap when ?url= already contains an actual http(s) URL (not a Tink CAES token)
      if (target && /^https?:\/\//i.test(target)) {
        return target;
      }
      return parsed.toString();
    }
  } catch {
    // Keep original URL when malformed
  }
  return str;
};

const resolveSingleGotoRedirect = async (gotoUrl) => {
  const normalized = unwrapSerperUrl(gotoUrl);
  if (!/^https?:\/\//i.test(normalized)) return normalized;
  try {
    await validateExternalUrl(normalized);
    const res = await fetch(normalized, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4000)
    });
    const location = res.headers.get('location');
    if (location && /^https?:\/\//i.test(location) && !isGoogleGotoUrl(location)) {
      await validateExternalUrl(location);
      return location;
    }
  } catch {
    // Keep clickable https://www.google.com/goto?url=... if upstream rejects HEAD/GET
  }
  return normalized;
};

const resolveSerperGotoUrls = async (rawData, headers = {}) => {
  if (!rawData || typeof rawData !== 'object' || !Array.isArray(rawData.organic)) {
    return rawData;
  }

  let workingData = rawData;
  const hasGotoLinks = workingData.organic.some((item) => isGoogleGotoUrl(item?.link));
  if (!hasGotoLinks) return workingData;

  // Step 1: Try Serper's /resolve helper endpoint when /goto links appear
  try {
    const resolveRes = await safeFetch('https://google.serper.dev/resolve', {
      method: 'POST',
      headers,
      body: workingData,
      timeoutMs: 5000,
      maxBytes: 512 * 1024
    });
    if (resolveRes?.ok && Array.isArray(resolveRes.data?.organic)) {
      workingData = resolveRes.data;
    }
  } catch {
    // Continue to direct 302 Location resolution below
  }

  // Step 2: Resolve any remaining google.com/goto?url=CAES... links via HTTP 302 Location header
  const updatedOrganic = await Promise.all(
    workingData.organic.map(async (item) => {
      if (!item?.link) return item;
      const unwrapped = unwrapSerperUrl(item.link);
      if (!isGoogleGotoUrl(unwrapped)) {
        return { ...item, link: unwrapped };
      }
      const directUrl = await resolveSingleGotoRedirect(unwrapped);
      return { ...item, link: directUrl };
    })
  );

  return { ...workingData, organic: updatedOrganic };
};

const TITLE_NOISE_SEGMENTS = new Set([
  'linkedin',
  'linkedin india',
  'naukri',
  'naukri.com',
  'glassdoor',
  'wellfound',
  'internshala',
  'indeed',
  'jobs',
  'search',
  'serper',
  'hiring',
  'india',
  'pune',
  'mumbai',
  'bengaluru',
  'bangalore',
  'delhi',
  'hyderabad',
  'nashik',
  'chennai',
  'remote'
]);

const parseSerperTitleAndCompany = (rawTitle = '', cleanUrl = '') => {
  const portal = detectPortalFromUrl(cleanUrl, 'Web');
  const parts = String(rawTitle || '')
    .split(/\s+[-|–]\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  let title = parts[0] || String(rawTitle || '').trim();
  let company = '';

  const atMatch = title.match(/\bat\s+([^,(-]+?)(?:\s*\(|$)/i);
  if (atMatch && atMatch[1]) {
    company = atMatch[1].trim();
  }

  if (!company) {
    for (let i = 1; i < parts.length; i++) {
      const seg = parts[i];
      if (!TITLE_NOISE_SEGMENTS.has(seg.toLowerCase())) {
        company = seg;
        break;
      }
    }
  }

  return {
    title,
    company: company || portal,
    source: portal
  };
};

export const JOB_FEED_EXTRACTORS = {
  remotive: (data) =>
    (data?.jobs || []).map((j) => ({
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location || 'Remote',
      tags: Array.isArray(j.tags) ? j.tags.join(' ') : j.category || '',
      url: j.url,
      source: 'Remotive',
      publishedAt: j.publication_date || null
    })),
  arbeitnow: (data) =>
    (data?.data || []).map((j) => ({
      title: j.title,
      company: j.company_name,
      location: j.location || (j.remote ? 'Remote' : ''),
      tags: Array.isArray(j.tags) ? j.tags.join(' ') : '',
      url: j.url,
      source: 'Arbeitnow',
      publishedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : null
    })),
  himalayas: (data) =>
    (data?.jobs || []).map((j) => ({
      title: j.title,
      company: j.companyName,
      location:
        Array.isArray(j.locationRestrictions) && j.locationRestrictions.length > 0
          ? j.locationRestrictions.join(', ')
          : 'Remote',
      tags: Array.isArray(j.categories) ? j.categories.join(' ') : '',
      url: j.applicationLink || j.guid,
      source: 'Himalayas',
      publishedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : null
    })),
  jobicy: (data) =>
    (data?.jobs || []).map((j) => ({
      title: j.jobTitle,
      company: j.companyName,
      location: j.jobGeo || 'Remote',
      tags: [j.jobIndustry, j.jobType].flat().filter(Boolean).join(' '),
      url: j.url,
      source: 'Jobicy',
      publishedAt: j.pubDate || null
    })),
  serper: (data) =>
    (data?.organic || []).map((item) => {
      const rawTitle = String(item.title || '').trim();
      const cleanUrl = unwrapSerperUrl(item.link);
      const { title, company, source } = parseSerperTitleAndCompany(rawTitle, cleanUrl);
      return {
        title,
        company,
        location: item.snippet?.match(/\b(Remote|India|Bengaluru|Bangalore|Mumbai|Pune|Delhi|Hyderabad|Nashik|Chennai|Noida|Gurgaon|USA|UK|Europe)\b/i)?.[0] || 'See listing',
        url: cleanUrl,
        source,
        publishedAt: item.date || null
      };
    }),
  serpapi: (data) =>
    (data?.jobs_results || []).map((j) => ({
      title: j.title,
      company: j.company_name,
      location: j.location || 'See listing',
      url: j.apply_options?.[0]?.link || j.share_link || j.related_links?.[0]?.link,
      source: j.via || detectPortalFromUrl(j.apply_options?.[0]?.link, 'Google Jobs'),
      publishedAt: j.detected_extensions?.posted_at || null
    })),
  jsearch: (data) =>
    (data?.data || []).map((j) => ({
      title: j.job_title,
      company: j.employer_name,
      location: [j.job_city, j.job_country].filter(Boolean).join(', ') || (j.job_is_remote ? 'Remote' : 'See listing'),
      url: j.job_apply_link || j.job_google_link,
      source: j.job_publisher || detectPortalFromUrl(j.job_apply_link, 'JSearch'),
      publishedAt: j.job_posted_at_datetime_utc || null
    }))
};

export const parseLocationTokens = (location = '') => {
  return String(location || '')
    .split(/[,;|]+|\bor\b/i)
    .map((part) => part.replace(/["'<>]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase())
    .filter(Boolean);
};

export const matchesLocationFilter = (jobLocation = '', locationTokens = []) => {
  if (!Array.isArray(locationTokens) || locationTokens.length === 0) return true;
  const locLower = String(jobLocation || '').toLowerCase();
  return locationTokens.some((tok) => {
    if (locLower.includes(tok)) return true;
    if (tok === 'remote' && /\b(remote|anywhere|worldwide|global)\b/.test(locLower)) return true;
    return false;
  });
};

export const extractKeywordMatchTokens = (keywords = '') => {
  const stopWords = new Set(['and', 'or', 'for', 'the', 'with', 'in', 'job', 'jobs', 'role', 'roles', 'openings']);
  const tokens = new Set();
  const phrases = String(keywords || '')
    .split(/[,;|]+/)
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);

  for (const phrase of phrases) {
    tokens.add(phrase);
    for (const part of phrase.split(/[\s/]+/)) {
      const cleaned = part.replace(/[^a-z0-9.+#-]/g, '');
      if (cleaned.length >= 2 && !stopWords.has(cleaned)) {
        tokens.add(cleaned);
      }
    }
  }
  return Array.from(tokens);
};

export const buildSerperRoleExpr = (keywordList = []) => {
  const rawTerms = [];
  for (const phrase of keywordList) {
    for (const sub of String(phrase).split('/')) {
      const clean = sub.replace(/["'<>]/g, ' ').replace(/\s+/g, ' ').trim();
      if (clean && !rawTerms.includes(clean)) {
        rawTerms.push(clean);
      }
    }
  }
  const chosen = rawTerms.slice(0, 5);
  if (chosen.length === 0) return '"software engineer"';
  return `(${chosen.map((k) => `"${k}"`).join(' OR ')})`;
};

export const buildExperienceQueryClause = (experience = '') => {
  const clean = String(experience || '')
    .replace(/["'<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';

  const lower = clean.toLowerCase();
  if (
    /\b(fresher|freshers|entry|intern|internship|graduate)\b/.test(lower) ||
    /\b0\s*[-–to]+\s*[12]\s*(?:yr|yrs|year|years)?\b/.test(lower)
  ) {
    return '("fresher" OR "entry level" OR "0-1" OR "0-2" OR "junior")';
  }
  return `"${clean}"`;
};

export const isExperienceMismatch = (title = '', experience = '') => {
  const expLower = String(experience || '').toLowerCase().trim();
  if (!expLower) return false;

  const wantsJunior =
    /\b(fresher|freshers|entry|intern|internship|graduate|junior)\b/.test(expLower) ||
    /\b0\s*[-–to]+\s*[12]\b/.test(expLower);

  if (wantsJunior) {
    const titleLower = String(title || '').toLowerCase();
    const isClearlySenior = /\b(senior|sr\.|staff|principal|lead|director|vp|manager|architect|head of)\b/.test(
      titleLower
    );
    const mentionsJunior = /\b(junior|jr\.|intern|fresher|entry|associate|trainee)\b/.test(titleLower);
    return isClearlySenior && !mentionsJunior;
  }

  return false;
};

registerTool(
  {
    name: 'fetch_job_openings',
    description:
      'Fetches latest job openings primarily via Serper.dev Google Search across LinkedIn, Naukri, Wellfound, Internshala, and Glassdoor (plus SerpAPI/JSearch if configured, and Remotive/Arbeitnow/Himalayas/Jobicy public feeds). Supports role keywords, experience level, location, and portal filters while preserving original apply URLs and fitting Telegram 4096-character limits.',
    parameters: {
      type: 'object',
      properties: {
        keywords: {
          type: 'string',
          description: 'Comma-separated role or skill keywords (e.g., "react,node,software engineer,intern")'
        },
        experience: {
          type: 'string',
          description: 'Target experience level or years (e.g., "fresher", "0-2 years", "2-5 years", "senior", "internship")'
        },
        location: {
          type: 'string',
          description: 'Optional location filter (e.g., "remote", "india", "bangalore", "usa")'
        },
        portals: {
          type: 'string',
          description: 'Optional comma-separated target domains for Serper search (default: linkedin,naukri,wellfound,internshala,glassdoor)'
        },
        datePosted: {
          type: 'string',
          enum: ['today', 'week', 'month'],
          description: 'Recency window for search/aggregator APIs (default: today)'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Maximum number of matched jobs to return (default 50)'
        }
      }
    }
  },
  async ({ keywords = '', experience = '', location = '', portals = '', datePosted = 'today', limit = 50 } = {}, context = {}) => {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const keywordList = String(keywords || '')
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    const matchTokens = extractKeywordMatchTokens(keywords);
    const cleanExp = String(experience || '').trim();
    const locTokens = parseLocationTokens(location);
    const primaryQuery = keywordList[0] || 'software engineer';
    const simpleTag = matchTokens.find((t) => /^[a-z0-9-]{2,24}$/.test(t) && t !== 'intern' && t !== 'software') || '';

    const resolveCred = async (provider, envVar) => {
      if (typeof context.resolveCredential === 'function') {
        const stored = await context.resolveCredential(provider).catch(() => null);
        if (stored?.apiKey) return stored.apiKey;
      }
      return process.env[envVar] || null;
    };

    const [serperKey, serpapiKey, jsearchKey] = await Promise.all([
      resolveCred('serper', 'SERPER_API_KEY'),
      resolveCred('serpapi', 'SERPAPI_API_KEY'),
      resolveCred('jsearch', 'JSEARCH_RAPIDAPI_KEY')
    ]);

    const portalMap = {
      linkedin: ['site:linkedin.com/jobs'],
      naukri: ['site:naukri.com/job-listings'],
      wellfound: ['site:wellfound.com/jobs'],
      internshala: ['site:internshala.com/job', 'site:internshala.com/internship'],
      glassdoor: ['site:glassdoor.co.in/job-listing', 'site:glassdoor.com/job-listing']
    };
    const chosenPortals = String(portals || '')
      .split(',')
      .map((p) => p.trim().toLowerCase())
      .filter((p) => Object.hasOwn(portalMap, p));
    const effectivePortals = chosenPortals.length > 0 ? chosenPortals : Object.keys(portalMap);

    // Put portal/search aggregators first so Serper LinkedIn/Naukri/Glassdoor jobs appear at the top of the digest
    const sourceSpecs = [];

    if (serperKey) {
      const siteFilter = effectivePortals.flatMap((p) => portalMap[p]).join(' OR ');
      const roleExpr = buildSerperRoleExpr(keywordList);
      const expClause = buildExperienceQueryClause(cleanExp);
      const locClause =
        locTokens.length > 0 ? `(${locTokens.slice(0, 5).map((l) => `"${l}"`).join(' OR ')})` : '';
      const serperQuery = `(${siteFilter}) ${roleExpr}${expClause ? ` ${expClause}` : ''}${locClause ? ` ${locClause}` : ''}`;
      const tbs = datePosted === 'month' ? 'qdr:m' : datePosted === 'week' ? 'qdr:w' : 'qdr:d';
      const prefersIndia = locTokens.some((l) =>
        ['india', 'pune', 'mumbai', 'bengaluru', 'bangalore', 'delhi', 'hyderabad', 'nashik', 'chennai', 'noida', 'gurgaon'].includes(l)
      );
      const glParam = prefersIndia ? { gl: 'in' } : {};

      sourceSpecs.push({
        name: 'Serper (Portals)',
        isSerper: true,
        url: 'https://google.serper.dev/search',
        method: 'POST',
        headers: {
          'X-API-KEY': serperKey,
          'Content-Type': 'application/json'
        },
        // Serper standard num=10 works reliably across plans (Google deprecated large num values like 30/100)
        body: { q: serperQuery, num: 10, tbs, ...glParam },
        fallbackBodies: [
          ...(tbs === 'qdr:d' ? [{ q: serperQuery, num: 10, tbs: 'qdr:w', ...glParam }] : []),
          ...(expClause
            ? [{ q: `(${siteFilter}) ${roleExpr}${locClause ? ` ${locClause}` : ''}`, num: 10, tbs: tbs === 'qdr:m' ? 'qdr:m' : 'qdr:w', ...glParam }]
            : []),
          { q: `(${siteFilter}) ${roleExpr}`, num: 10, ...glParam }
        ],
        skipKeywordFilter: true,
        skipLocationFilter: true,
        extract: JOB_FEED_EXTRACTORS.serper
      });
    }

    if (serpapiKey) {
      const locText = locTokens.slice(0, 2).join(' ');
      const q = `${keywordList.slice(0, 3).join(' OR ') || primaryQuery}${cleanExp ? ` ${cleanExp}` : ''}${locText ? ` ${locText}` : ''}`;
      sourceSpecs.push({
        name: 'SerpAPI (Google Jobs)',
        url: `https://serpapi.com/search.json?engine=google_jobs&q=${encodeURIComponent(q)}&api_key=${encodeURIComponent(serpapiKey)}`,
        method: 'GET',
        skipKeywordFilter: true,
        skipLocationFilter: true,
        extract: JOB_FEED_EXTRACTORS.serpapi
      });
    }

    if (jsearchKey) {
      const locText = locTokens.slice(0, 2).join(' ');
      const q = `${keywordList.slice(0, 3).join(' ') || primaryQuery}${cleanExp ? ` ${cleanExp}` : ''}${locText ? ` in ${locText}` : ''}`;
      const jDate = datePosted === 'month' ? 'month' : datePosted === 'week' ? 'week' : 'today';
      sourceSpecs.push({
        name: 'JSearch (RapidAPI)',
        url: `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(q)}&page=1&num_pages=2&date_posted=${jDate}`,
        method: 'GET',
        headers: {
          'X-RapidAPI-Key': jsearchKey,
          'X-RapidAPI-Host': 'jsearch.p.rapidapi.com'
        },
        skipKeywordFilter: true,
        skipLocationFilter: true,
        extract: JOB_FEED_EXTRACTORS.jsearch
      });
    }

    sourceSpecs.push(
      {
        name: 'Remotive',
        url: 'https://remotive.com/api/remote-jobs?limit=100',
        method: 'GET',
        skipKeywordFilter: false,
        extract: JOB_FEED_EXTRACTORS.remotive
      },
      {
        name: 'Arbeitnow',
        url: 'https://www.arbeitnow.com/api/job-board-api',
        method: 'GET',
        skipKeywordFilter: false,
        extract: JOB_FEED_EXTRACTORS.arbeitnow
      },
      {
        name: 'Himalayas',
        url: 'https://himalayas.app/jobs/api?limit=50',
        method: 'GET',
        skipKeywordFilter: false,
        extract: JOB_FEED_EXTRACTORS.himalayas
      },
      {
        name: 'Jobicy',
        url: `https://jobicy.com/api/v2/remote-jobs?count=50${simpleTag ? `&tag=${encodeURIComponent(simpleTag)}` : ''}`,
        method: 'GET',
        skipKeywordFilter: false,
        extract: JOB_FEED_EXTRACTORS.jobicy
      }
    );

    const settled = await Promise.allSettled(
      sourceSpecs.map(async (spec) => {
        const invokeFetch = (bodyPayload) =>
          safeFetch(spec.url, {
            method: spec.method || 'GET',
            headers: spec.headers || {},
            body: bodyPayload,
            timeoutMs: 10000,
            maxBytes: 512 * 1024
          });

        if (!spec.isSerper) {
          const res = await invokeFetch(spec.body);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return { spec, items: spec.extract(res.data), fallbackUsed: false };
        }

        // For Serper, try primary query first, then automatically fall back across looser windows/queries on HTTP 4xx or 0 hits
        const attempts = [spec.body, ...(Array.isArray(spec.fallbackBodies) ? spec.fallbackBodies : [])];
        let lastError = null;
        let winningBody = null;
        let items = [];

        for (let idx = 0; idx < attempts.length; idx++) {
          const candidateBody = attempts[idx];
          const res = await invokeFetch(candidateBody).catch((err) => {
            lastError = err.message;
            return null;
          });
          if (!res) continue;
          if (!res.ok) {
            const apiMsg = typeof res.data === 'object' ? res.data?.message || res.data?.error : '';
            lastError = `HTTP ${res.status}${apiMsg ? `: ${apiMsg}` : ''}`;
            continue;
          }
          const resolvedPayload = await resolveSerperGotoUrls(res.data, spec.headers);
          const extracted = spec.extract(resolvedPayload);
          if (extracted.length > 0) {
            items = extracted;
            winningBody = candidateBody;
            lastError = null;
            break;
          }
          winningBody = candidateBody;
        }

        if (items.length === 0 && lastError) {
          throw new Error(lastError);
        }

        // Fetch page 2 (next 10 results) when page 1 succeeded strongly so Telegram gets rich portal coverage
        if (items.length >= 8 && safeLimit > 10 && winningBody) {
          const p2Res = await invokeFetch({ ...winningBody, page: 2 }).catch(() => null);
          if (p2Res?.ok) {
            const p2Resolved = await resolveSerperGotoUrls(p2Res.data, spec.headers);
            items = [...items, ...spec.extract(p2Resolved)];
          }
        }

        const fallbackUsed = Boolean(winningBody && winningBody !== spec.body);
        return { spec, items, fallbackUsed };
      })
    );

    const seenKeys = new Set();
    const collected = [];
    const sources = {};

    for (let i = 0; i < settled.length; i++) {
      const spec = sourceSpecs[i];
      const outcome = settled[i];
      if (outcome.status === 'fulfilled') {
        sources[spec.name] = {
          ok: true,
          rawCount: outcome.value.items.length,
          ...(outcome.value.fallbackUsed ? { fallbackUsed: true } : {})
        };
        for (const item of outcome.value.items) {
          if (!item?.title || !item?.url) continue;
          const cleanTitle = String(item.title).trim();
          const cleanCompany = String(item.company || 'Unknown').trim();
          const cleanLoc = String(item.location || 'Remote').trim();
          const cleanTags = String(item.tags || '').trim();
          const cleanUrl = String(item.url).trim();
          if (!/^https?:\/\//i.test(cleanUrl)) continue;

          if (!spec.skipKeywordFilter && matchTokens.length > 0) {
            const haystack = `${cleanTitle} ${cleanCompany} ${cleanTags}`.toLowerCase();
            if (!matchTokens.some((tok) => haystack.includes(tok))) continue;
          }
          if (!spec.skipKeywordFilter && cleanExp && isExperienceMismatch(cleanTitle, cleanExp)) {
            continue;
          }
          if (!spec.skipLocationFilter && !matchesLocationFilter(cleanLoc, locTokens)) {
            continue;
          }

          const dedupKey = `${cleanTitle.toLowerCase()}|${cleanCompany.toLowerCase()}`;
          if (seenKeys.has(dedupKey) || seenKeys.has(cleanUrl)) continue;
          seenKeys.add(dedupKey);
          seenKeys.add(cleanUrl);

          collected.push({
            title: cleanTitle,
            company: cleanCompany,
            location: cleanLoc,
            source: item.source,
            url: cleanUrl,
            publishedAt: item.publishedAt
          });
        }
      } else {
        sources[spec.name] = { ok: false, error: outcome.reason?.message || 'Unavailable' };
      }
    }

    // Prioritize aggregator/portal results first (already collected first), capped at safeLimit
    const jobs = collected.slice(0, safeLimit);

    // Pack maximum complete compact entries (keeping original URLs intact) within Telegram's 4096-char cap
    const headerParts = [`Latest Job Openings (${new Date().toISOString().slice(0, 10)})`];
    if (cleanExp) headerParts.push(`Exp: ${cleanExp}`);
    const header = headerParts.join(' · ');
    let digest = header;
    let packedCount = 0;

    for (let idx = 0; idx < jobs.length; idx++) {
      const j = jobs[idx];
      const shortTitle = j.title.length > 52 ? `${j.title.slice(0, 49)}...` : j.title;
      const shortCompany = j.company.length > 26 ? `${j.company.slice(0, 23)}...` : j.company;
      const shortLoc = j.location.length > 20 ? `${j.location.slice(0, 17)}...` : j.location;
      const entry = `\n\n${idx + 1}. ${shortTitle} @ ${shortCompany} (${shortLoc}) [${j.source}]\n${j.url}`;
      if (digest.length + entry.length <= 4050) {
        digest += entry;
        packedCount += 1;
      } else {
        break;
      }
    }

    if (jobs.length === 0) {
      const sourceSummary = Object.entries(sources)
        .map(([name, info]) => `${name}: ${info.ok ? `${info.rawCount} raw` : info.error}`)
        .join(', ');
      digest = `${header}\n\nNo matching openings found for the current filters.\nChecked: ${sourceSummary}`;
    }

    return {
      totalMatched: collected.length,
      returnedCount: jobs.length,
      packedForTelegramCount: packedCount,
      telegramCharCount: digest.length,
      appliedFilters: {
        keywords: keywordList,
        experience: cleanExp || null,
        location: location || null,
        portals: effectivePortals,
        datePosted
      },
      configuredAggregators: {
        serper: Boolean(serperKey),
        serpapi: Boolean(serpapiKey),
        jsearch: Boolean(jsearchKey)
      },
      sources,
      jobs,
      telegramSafeDigest: digest
    };
  },
  { category: 'http' }
);

// -------------------- JSON, Filter, Text & Dataset Tools --------------------

registerTool(
  {
    name: 'transform_json',
    description: 'Extracts a nested path, picks or omits keys, or maps fields from a JSON object or array',
    parameters: {
      type: 'object',
      properties: {
        data: {
          description: 'JSON object or array to transform'
        },
        extractPath: {
          type: 'string',
          description: 'Optional dot-separated path to extract before picking/omitting'
        },
        pickFields: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of top-level keys to keep'
        },
        omitFields: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of top-level keys to remove'
        }
      },
      required: ['data']
    }
  },
  ({ data, extractPath, pickFields, omitFields }) => {
    let target = data;
    if (typeof extractPath === 'string' && extractPath.trim()) {
      target = getNestedValue(data, extractPath.trim());
    }

    const transformObject = (obj) => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
      let result = { ...obj };
      if (Array.isArray(pickFields) && pickFields.length > 0) {
        result = {};
        for (const key of pickFields) {
          if (typeof key === 'string' && Object.hasOwn(obj, key)) {
            result[key] = obj[key];
          }
        }
      }
      if (Array.isArray(omitFields) && omitFields.length > 0) {
        for (const key of omitFields) {
          if (typeof key === 'string') {
            delete result[key];
          }
        }
      }
      return result;
    };

    const transformed = Array.isArray(target)
      ? target.map(transformObject)
      : transformObject(target);

    return { transformed };
  },
  { category: 'data' }
);

registerTool(
  {
    name: 'filter_data',
    description: 'Filters an array of objects by a field condition (equals, not_equals, contains, gt, lt, exists)',
    parameters: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          description: 'Array of objects to filter'
        },
        field: {
          type: 'string',
          description: 'Dot-separated field path to inspect'
        },
        operator: {
          type: 'string',
          enum: ['equals', 'not_equals', 'contains', 'gt', 'lt', 'exists'],
          description: 'Comparison operator'
        },
        value: {
          description: 'Expected value for comparison'
        }
      },
      required: ['items', 'field', 'operator']
    }
  },
  ({ items, field, operator, value }) => {
    if (!Array.isArray(items) || items.length > 5000) {
      throw new ValidationError('items must be an array of at most 5000 elements');
    }
    const validOps = ['equals', 'not_equals', 'contains', 'gt', 'lt', 'exists'];
    if (!validOps.includes(operator)) {
      throw new ValidationError(`Unsupported filter operator: ${operator}`);
    }

    const filtered = items.filter((item) => {
      const actual = getNestedValue(item, field);
      switch (operator) {
        case 'equals':
          return actual === value;
        case 'not_equals':
          return actual !== value;
        case 'contains':
          if (typeof actual === 'string') return actual.includes(String(value ?? ''));
          if (Array.isArray(actual)) return actual.includes(value);
          return false;
        case 'gt':
          return typeof actual === 'number' && typeof value === 'number' && actual > value;
        case 'lt':
          return typeof actual === 'number' && typeof value === 'number' && actual < value;
        case 'exists':
          return actual !== undefined && actual !== null;
        default:
          return false;
      }
    });

    return {
      totalInput: items.length,
      matchedCount: filtered.length,
      items: filtered
    };
  },
  { category: 'data' }
);

registerTool(
  {
    name: 'process_text',
    description: 'Processes text: returns length/word/line metrics and performs safe transformations (lowercase, uppercase, trim, truncate, split_lines)',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        operation: {
          type: 'string',
          enum: ['metrics', 'lowercase', 'uppercase', 'trim', 'truncate', 'split_lines']
        },
        maxLength: {
          type: 'integer',
          minimum: 1,
          maximum: 50000
        }
      },
      required: ['text', 'operation']
    }
  },
  ({ text, operation = 'metrics', maxLength = 500 }) => {
    if (typeof text !== 'string') {
      throw new ValidationError('text must be a string');
    }
    if (text.length > 100000) {
      throw new ValidationError('text exceeds maximum allowed length');
    }

    const words = text.trim() ? text.trim().split(/\s+/) : [];
    const lines = text.split(/\r?\n/);

    const metrics = {
      characterCount: text.length,
      wordCount: words.length,
      lineCount: lines.length
    };

    switch (operation) {
      case 'metrics':
        return metrics;
      case 'lowercase':
        return { ...metrics, text: text.toLowerCase() };
      case 'uppercase':
        return { ...metrics, text: text.toUpperCase() };
      case 'trim':
        return { ...metrics, text: text.trim() };
      case 'truncate': {
        const limit = Number.isInteger(maxLength) && maxLength > 0 ? maxLength : 500;
        return {
          ...metrics,
          text: text.length > limit ? `${text.slice(0, limit)}...` : text
        };
      }
      case 'split_lines':
        return { ...metrics, lines };
      default:
        throw new ValidationError(`Unsupported text operation: ${operation}`);
    }
  },
  { category: 'text' }
);

registerTool(
  {
    name: 'analyze_dataset',
    description: 'Analyzes an array of objects: computes total records, numeric field summary stats, and optional group-by counts',
    parameters: {
      type: 'object',
      properties: {
        records: {
          type: 'array',
          description: 'Array of JSON objects'
        },
        numericField: {
          type: 'string',
          description: 'Optional numeric field path to summarize'
        },
        groupByField: {
          type: 'string',
          description: 'Optional field path to count occurrences by group'
        }
      },
      required: ['records']
    }
  },
  ({ records, numericField, groupByField }) => {
    if (!Array.isArray(records) || records.length > 5000) {
      throw new ValidationError('records must be an array of at most 5000 items');
    }

    const summary = {
      totalRecords: records.length
    };

    if (typeof numericField === 'string' && numericField.trim()) {
      const values = records
        .map((r) => getNestedValue(r, numericField.trim()))
        .filter((v) => typeof v === 'number' && Number.isFinite(v));

      if (values.length > 0) {
        const sum = values.reduce((a, b) => a + b, 0);
        summary.numericStats = {
          field: numericField.trim(),
          count: values.length,
          sum,
          average: sum / values.length,
          min: Math.min(...values),
          max: Math.max(...values)
        };
      } else {
        summary.numericStats = { field: numericField.trim(), count: 0 };
      }
    }

    if (typeof groupByField === 'string' && groupByField.trim()) {
      const groups = {};
      for (const r of records) {
        const val = getNestedValue(r, groupByField.trim());
        const key = val === undefined || val === null ? '__missing__' : String(val);
        groups[key] = (groups[key] || 0) + 1;
      }
      summary.groups = groups;
      summary.uniqueGroups = Object.keys(groups).length;
    }

    return summary;
  },
  { category: 'data' }
);

// -------------------- Restricted / Approval-Gated Tools --------------------

registerTool(
  {
    name: 'prepare_telegram_message',
    description: 'Prepares a Telegram notification for human approval. Does not send the message.',
    parameters: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          description: 'Message to be delivered to Telegram'
        }
      },
      required: ['message']
    }
  },
  ({ message }) => {
    if (typeof message !== 'string' || !message.trim()) {
      throw new ValidationError('Telegram message is required');
    }
    if (message.length > 4096) {
      throw new ValidationError('Telegram message is too long');
    }
    return {
      message: message.trim(),
      status: 'pending_approval',
      requiresApproval: true
    };
  },
  {
    category: 'notification',
    restricted: true,
    requiresApproval: true,
    permittedByDefault: false
  }
);

// -------------------- Sub-workflow Execution Tool (Restricted, recursion-limited) --------------------

let subworkflowRunner = null;
export const setSubworkflowRunner = (fn) => {
  subworkflowRunner = fn;
};

registerTool(
  {
    name: 'execute_workflow',
    description: 'Executes an authorized workflow owned by the current user, subject to recursion limits.',
    parameters: {
      type: 'object',
      properties: {
        workflowId: {
          type: 'string',
          description: 'ID of the workflow to execute'
        }
      },
      required: ['workflowId']
    }
  },
  async ({ workflowId }, context = {}) => {
    if (typeof workflowId !== 'string' || !workflowId.trim()) {
      throw new ValidationError('workflowId is required');
    }
    if (!context.userId) {
      throw new ValidationError('User ownership context is required to execute a workflow');
    }
    const depth = Number(context.recursionDepth || 0);
    const maxDepth = Number(context.maxRecursionDepth || 3);
    if (depth >= maxDepth) {
      throw new ValidationError(`Sub-workflow recursion limit (${maxDepth}) exceeded`);
    }
    if (typeof subworkflowRunner !== 'function') {
      throw new Error('Sub-workflow runner is not configured');
    }
    return subworkflowRunner({
      workflowId: workflowId.trim(),
      userId: context.userId,
      recursionDepth: depth + 1,
      maxRecursionDepth: maxDepth
    });
  },
  {
    category: 'orchestration',
    restricted: true,
    requiresApproval: false,
    permittedByDefault: false
  }
);

// -------------------- Registry Accessors & Validation --------------------

export const getAllToolEntries = () => Array.from(registry.values());

export const tools = getAllToolEntries().map((entry) => entry.definition);

export const getToolEntry = (name) => (typeof name === 'string' ? registry.get(name) || null : null);

export const getDefaultPermittedToolNames = () =>
  getAllToolEntries()
    .filter((entry) => entry.meta.permittedByDefault && !entry.meta.restricted)
    .map((entry) => entry.definition.name);

export const listToolCatalog = () =>
  getAllToolEntries().map((entry) => ({
    name: entry.definition.name,
    description: entry.definition.description,
    parameters: entry.definition.parameters,
    category: entry.meta.category,
    restricted: entry.meta.restricted,
    requiresApproval: entry.meta.requiresApproval,
    permittedByDefault: entry.meta.permittedByDefault
  }));

/**
 * Validates and deduplicates an allowedTools configuration before saving or running Gemini.
 * Ensures unknown tools, empty arrays, and unauthorized restricted tools are rejected.
 */
export const validateAllowedTools = (allowedTools, options = {}) => {
  const {
    allowApprovalTools = false,
    allowSubworkflowTool = false
  } = options;

  const selectedTools =
    allowedTools === undefined ? getDefaultPermittedToolNames() : allowedTools;

  if (!Array.isArray(selectedTools) || selectedTools.length === 0) {
    throw new ValidationError('Agent requires a valid tools array');
  }

  const seen = new Set();
  const uniqueTools = [];

  for (const toolName of selectedTools) {
    if (typeof toolName !== 'string' || !toolName.trim()) {
      throw new ValidationError('Invalid or unauthorized agent tool');
    }

    const entry = registry.get(toolName);
    if (!entry) {
      throw new ValidationError(`Invalid or unauthorized agent tool: ${toolName}`);
    }

    if (entry.meta.restricted) {
      const allowedViaApproval = allowApprovalTools && entry.meta.requiresApproval;
      const allowedViaSubworkflow = allowSubworkflowTool && toolName === 'execute_workflow';
      if (!allowedViaApproval && !allowedViaSubworkflow) {
        throw new ValidationError(`Invalid or unauthorized agent tool: ${toolName}`);
      }
    }

    if (!seen.has(toolName)) {
      seen.add(toolName);
      uniqueTools.push(toolName);
    }
  }

  return uniqueTools;
};

export const getToolDeclarationsForNames = (toolNames) =>
  toolNames
    .map((name) => registry.get(name)?.definition)
    .filter(Boolean);

/**
 * Executes a registered tool by name after checking existence and basic argument shape.
 */
export const executeTool = async (name, args = {}, context = {}) => {
  const entry = registry.get(name);
  if (!entry) {
    throw new ValidationError('Unknown tool');
  }

  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    throw new ValidationError('Invalid tool arguments');
  }

  const result = await entry.handler(args, context);

  if (!result || typeof result !== 'object') {
    throw new Error('Invalid tool result');
  }

  if (Object.hasOwn(result, 'result') && typeof result.result === 'number' && !Number.isFinite(result.result)) {
    throw new Error('Invalid tool result');
  }

  return result;
};
