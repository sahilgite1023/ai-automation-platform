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
    name: 'Daily Autonomous Job Digest',
    description: 'Fetches latest openings via public APIs + Serper.dev / SerpAPI / JSearch (if configured in Settings), keeps original links, and packs the max fitting Telegram.',
    category: 'Autonomous AI',
    schedule: { enabled: false, cronExpression: '0 9 * * *', timezone: 'Asia/Kolkata' },
    nodes: [
      {
        id: 'n1',
        type: 'scheduleTrigger',
        position: { x: 60, y: 180 },
        data: { label: 'Daily 9AM IST', cronExpression: '0 9 * * *', timezone: 'Asia/Kolkata' }
      },
      {
        id: 'n2',
        type: 'autonomousAgent',
        position: { x: 370, y: 180 },
        data: {
          label: 'Job Digest Agent',
          prompt:
            'Call fetch_job_openings with keywords "software engineer,react,node,developer", datePosted "today", and limit 50. Return ONLY the exact telegramSafeDigest string from the tool result so every original apply link is preserved and fits inside Telegram 4096 characters.',
          allowedTools: ['fetch_job_openings', 'get_current_datetime'],
          maxIterations: 4,
          maxToolCalls: 6,
          timeoutMs: 35000,
          includePreviousContext: false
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
  }
];
