export const JOB_PORTAL_OPTIONS = [
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'naukri', label: 'Naukri' },
  { id: 'wellfound', label: 'Wellfound' },
  { id: 'internshala', label: 'Internshala' },
  { id: 'glassdoor', label: 'Glassdoor' }
];

export const EXPERIENCE_PRESETS = [
  'Fresher / 0-1 years',
  '0-2 years',
  '2-4 years',
  '4-6 years',
  '5+ years / Senior',
  'Internship'
];

export const DEFAULT_JOB_DIGEST_PREFS = {
  userPrompt:
    'Find Software Engineer, Full Stack, React, and Node.js developer jobs suitable for my experience level.',
  experience: '0-2 years',
  location: 'India, Remote',
  portals: ['linkedin', 'naukri', 'wellfound', 'internshala', 'glassdoor'],
  datePosted: 'today',
  cronExpression: '0 9 * * *',
  timezone: 'Asia/Kolkata'
};

export const buildJobDigestWorkflow = (overrides = {}) => {
  const prefs = { ...DEFAULT_JOB_DIGEST_PREFS, ...overrides };
  const cleanPrompt = String(prefs.userPrompt || DEFAULT_JOB_DIGEST_PREFS.userPrompt).trim();
  const cleanExp = String(prefs.experience || '').trim();
  const cleanLoc = String(prefs.location || '').trim();
  const portalList = (Array.isArray(prefs.portals) && prefs.portals.length > 0
    ? prefs.portals
    : DEFAULT_JOB_DIGEST_PREFS.portals
  ).join(',');
  const datePosted = ['today', 'week', 'month'].includes(prefs.datePosted) ? prefs.datePosted : 'today';
  const cronExpression = String(prefs.cronExpression || '0 9 * * *').trim();
  const timezone = String(prefs.timezone || 'Asia/Kolkata').trim();

  const triggerPrompt = [
    cleanPrompt,
    cleanExp ? `Experience: ${cleanExp}` : null,
    cleanLoc ? `Location: ${cleanLoc}` : null,
    `Portals: ${portalList}`,
    `Posted: ${datePosted}`
  ]
    .filter(Boolean)
    .join(' | ');

  const agentPrompt = [
    'Find the latest matching job openings using Serper.dev multi-portal search and public job APIs.',
    '',
    `User Job & Experience Prompt: ${cleanPrompt}`,
    cleanExp ? `Preferred Experience: ${cleanExp}` : null,
    cleanLoc ? `Preferred Location: ${cleanLoc}` : null,
    `Target Portals: ${portalList}`,
    `Date Window: ${datePosted}`,
    '',
    'Execution Rules:',
    '1. Always check <workflow_data>.userPrompt (if present) first — if the user updated the job role, skills, experience level, or location in the trigger prompt or runtime input, prioritize those criteria.',
    '2. Extract comma-separated role/skill keywords, experience, location, portals, and datePosted, then call fetch_job_openings with limit 50.',
    '3. Return ONLY the exact telegramSafeDigest string from the tool result so original apply links are preserved and fit inside Telegram 4096 characters.'
  ]
    .filter(Boolean)
    .join('\n');

  return {
    name: 'Daily Autonomous Job Search (Serper)',
    description:
      'Uses Serper.dev (LinkedIn, Naukri, Wellfound, Internshala, Glassdoor) + public job feeds tailored to your prompt & experience level, then delivers original apply links to Telegram.',
    schedule: { enabled: false, cronExpression, timezone },
    nodes: [
      {
        id: 'n1',
        type: 'scheduleTrigger',
        position: { x: 60, y: 180 },
        data: {
          label: 'Daily Job Trigger',
          cronExpression,
          timezone,
          prompt: triggerPrompt
        }
      },
      {
        id: 'n2',
        type: 'autonomousAgent',
        position: { x: 370, y: 180 },
        data: {
          label: 'Serper Job Search Agent',
          prompt: agentPrompt,
          allowedTools: ['fetch_job_openings', 'get_current_datetime'],
          maxIterations: 5,
          maxToolCalls: 8,
          timeoutMs: 45000,
          includePreviousContext: true
        }
      },
      {
        id: 'n3',
        type: 'telegram',
        position: { x: 700, y: 180 },
        data: {
          label: 'Send Telegram Digest',
          message: '',
          fitToTelegramLimit: true
        }
      }
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' }
    ]
  };
};

const defaultJobDigest = buildJobDigestWorkflow();

export const WORKFLOW_TEMPLATES = [
  {
    id: 'ai-data-analysis',
    name: 'AI-Powered Data Analysis',
    description: 'Fetches external posts, runs structured Gemini JSON analysis, checks notification threshold, and routes to Telegram.',
    category: 'AI & Analytics',
    nodes: [
      { id: 'n1', type: 'manualTrigger', position: { x: 60, y: 180 }, data: { label: 'Manual Start' } },
      {
        id: 'n2',
        type: 'httpRequest',
        position: { x: 340, y: 180 },
        data: { label: 'Fetch Posts API', method: 'GET', url: 'https://jsonplaceholder.typicode.com/posts', timeoutMs: 10000 }
      },
      {
        id: 'n3',
        type: 'aiAgent',
        position: { x: 630, y: 180 },
        data: {
          label: 'Structured Gemini Analysis',
          outputFormat: 'json',
          prompt: 'Analyze the fetched posts. Return totalPosts, uniqueUsers, a concise analysis, and set shouldNotify to true if totalPosts > 0.'
        }
      },
      {
        id: 'n4',
        type: 'condition',
        position: { x: 920, y: 180 },
        data: { label: 'Should Notify?', field: 'data.shouldNotify', operator: 'boolean', expectedValue: true }
      },
      {
        id: 'n5',
        type: 'telegram',
        position: { x: 1230, y: 100 },
        data: { label: 'Send Summary', message: '' }
      }
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
      { id: 'e3-4', source: 'n3', target: 'n4' },
      { id: 'e4-5', source: 'n4', target: 'n5', sourceHandle: 'true' }
    ]
  },
  {
    id: 'http-api-monitoring',
    name: 'HTTP API Monitoring',
    description: 'Scheduled health check against a public JSON API with status evaluation and alert dispatch.',
    category: 'Monitoring',
    schedule: { enabled: false, cronExpression: '*/15 * * * *', timezone: 'UTC' },
    nodes: [
      {
        id: 'n1',
        type: 'scheduleTrigger',
        position: { x: 60, y: 180 },
        data: { label: 'Every 15 Mins', cronExpression: '*/15 * * * *', timezone: 'UTC' }
      },
      {
        id: 'n2',
        type: 'httpRequest',
        position: { x: 350, y: 180 },
        data: { label: 'Check API Endpoint', method: 'GET', url: 'https://jsonplaceholder.typicode.com/posts', timeoutMs: 8000 }
      },
      {
        id: 'n3',
        type: 'condition',
        position: { x: 650, y: 180 },
        data: { label: 'Status == 200?', field: 'status', operator: 'equals', expectedValue: 200 }
      },
      {
        id: 'n4',
        type: 'dataTransform',
        position: { x: 960, y: 110 },
        data: { label: 'Format Healthy Log', mode: 'template', template: 'API Monitor OK: HTTP {{status}}' }
      },
      {
        id: 'n5',
        type: 'telegram',
        position: { x: 960, y: 270 },
        data: { label: 'Alert on Failure', message: 'API Monitor Alert: unexpected status {{status}}' }
      }
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
      { id: 'e3-4', source: 'n3', target: 'n4', sourceHandle: 'true' },
      { id: 'e3-5', source: 'n3', target: 'n5', sourceHandle: 'false' }
    ]
  },
  {
    id: 'conditional-telegram',
    name: 'Conditional Telegram Notification',
    description: 'Filters records from an HTTP dataset and sends a Telegram alert only when matches exceed threshold.',
    category: 'Notifications',
    nodes: [
      { id: 'n1', type: 'manualTrigger', position: { x: 60, y: 180 }, data: { label: 'Manual Trigger' } },
      {
        id: 'n2',
        type: 'httpRequest',
        position: { x: 340, y: 180 },
        data: { label: 'Load Records', method: 'GET', url: 'https://jsonplaceholder.typicode.com/posts', timeoutMs: 10000 }
      },
      {
        id: 'n3',
        type: 'filter',
        position: { x: 630, y: 180 },
        data: { label: 'Filter User 1 Posts', arrayPath: 'data', field: 'userId', operator: 'equals', value: 1 }
      },
      {
        id: 'n4',
        type: 'condition',
        position: { x: 920, y: 180 },
        data: { label: 'Matches > 5?', field: 'matchedCount', operator: 'gt', expectedValue: 5 }
      },
      {
        id: 'n5',
        type: 'telegram',
        position: { x: 1220, y: 120 },
        data: { label: 'Notify Match Count', message: 'Found {{matchedCount}} matching posts for User 1.' }
      }
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
      { id: 'e3-4', source: 'n3', target: 'n4' },
      { id: 'e4-5', source: 'n4', target: 'n5', sourceHandle: 'true' }
    ]
  },
  {
    id: 'autonomous-research',
    name: 'Autonomous Research Agent',
    description: 'Autonomous agent using datetime, external post fetching, dataset analysis, and statistics tools.',
    category: 'Autonomous AI',
    nodes: [
      { id: 'n1', type: 'manualTrigger', position: { x: 80, y: 180 }, data: { label: 'Start Research' } },
      {
        id: 'n2',
        type: 'autonomousAgent',
        position: { x: 400, y: 180 },
        data: {
          label: 'Research Agent',
          prompt: 'Get the current UTC date and time, fetch 10 posts using fetch_posts, analyze the dataset grouped by userId, and summarize the key findings.',
          allowedTools: ['get_current_datetime', 'fetch_posts', 'analyze_dataset', 'calculate_statistics'],
          maxIterations: 6,
          maxToolCalls: 12,
          timeoutMs: 35000,
          includePreviousContext: true
        }
      },
      {
        id: 'n3',
        type: 'dataTransform',
        position: { x: 740, y: 180 },
        data: { label: 'Format Research Brief', mode: 'template', template: 'Research Report ({{model}}):\n{{text}}' }
      }
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' }
    ]
  },
  {
    id: 'human-approved-notification',
    name: 'Human-Approved Notification',
    description: 'Generates an AI summary, suspends at a Human Approval gate, and sends Telegram only after owner approval.',
    category: 'Governance & HITL',
    nodes: [
      { id: 'n1', type: 'manualTrigger', position: { x: 60, y: 180 }, data: { label: 'Start Pipeline' } },
      {
        id: 'n2',
        type: 'autonomousAgent',
        position: { x: 340, y: 180 },
        data: {
          label: 'Draft Status Brief',
          prompt: 'Fetch 5 posts and write a concise 2-sentence status update suitable for Telegram.',
          allowedTools: ['fetch_posts', 'get_current_datetime'],
          maxIterations: 4,
          maxToolCalls: 6,
          timeoutMs: 30000,
          includePreviousContext: true
        }
      },
      {
        id: 'n3',
        type: 'humanApproval',
        position: { x: 660, y: 180 },
        data: {
          label: 'Owner Approval Gate',
          title: 'Approve Telegram Broadcast',
          description: 'Review the AI-generated message before dispatching to Telegram.',
          actionType: 'telegram_notification',
          expiresInMinutes: 60
        }
      },
      {
        id: 'n4',
        type: 'telegram',
        position: { x: 980, y: 180 },
        data: { label: 'Send Approved Message', message: '{{payload.text}}' }
      }
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
      { id: 'e3-4', source: 'n3', target: 'n4' }
    ]
  },
  {
    id: 'scheduled-report',
    name: 'Scheduled Report Generation',
    description: 'Runs on a daily cron schedule to fetch, filter, summarize with Gemini, and format a structured report.',
    category: 'Automation',
    schedule: { enabled: false, cronExpression: '0 8 * * 1-5', timezone: 'UTC' },
    nodes: [
      {
        id: 'n1',
        type: 'scheduleTrigger',
        position: { x: 60, y: 180 },
        data: { label: 'Weekday 8AM', cronExpression: '0 8 * * 1-5', timezone: 'UTC' }
      },
      {
        id: 'n2',
        type: 'httpRequest',
        position: { x: 350, y: 180 },
        data: { label: 'Fetch Source Data', method: 'GET', url: 'https://jsonplaceholder.typicode.com/posts', timeoutMs: 10000 }
      },
      {
        id: 'n3',
        type: 'filter',
        position: { x: 640, y: 180 },
        data: { label: 'Filter Team Posts', arrayPath: 'data', field: 'userId', operator: 'lt', value: 4 }
      },
      {
        id: 'n4',
        type: 'aiAgent',
        position: { x: 930, y: 180 },
        data: {
          label: 'Executive Digest',
          outputFormat: 'text',
          prompt: 'Summarize the filtered posts into a crisp executive report with bullet points.'
        }
      }
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
      { id: 'e3-4', source: 'n3', target: 'n4' }
    ]
  },
  {
    id: 'daily-job-digest',
    category: 'Autonomous AI',
    supportsJobPromptCustomizer: true,
    ...defaultJobDigest
  }
];
