export const NODE_CATEGORIES = {
  triggers: { label: 'Triggers', color: 'text-emerald-400', badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  ai: { label: 'AI & Agents', color: 'text-indigo-400', badgeBg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
  logic: { label: 'Logic & Data', color: 'text-amber-400', badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  integrations: { label: 'Integrations', color: 'text-sky-400', badgeBg: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
  safety: { label: 'Governance', color: 'text-rose-400', badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/20' }
};

export const NODE_DEFINITIONS = [
  {
    type: 'manualTrigger',
    label: 'Manual Trigger',
    category: 'triggers',
    description: 'Starts the workflow on manual execution.',
    isTrigger: true,
    defaultData: { label: 'Manual Trigger' }
  },
  {
    type: 'scheduleTrigger',
    label: 'Schedule Trigger',
    category: 'triggers',
    description: 'Runs workflow automatically on a cron schedule.',
    isTrigger: true,
    defaultData: {
      label: 'Schedule Trigger',
      cronExpression: '0 9 * * *',
      timezone: 'UTC'
    }
  },
  {
    type: 'webhookTrigger',
    label: 'Webhook Trigger',
    category: 'triggers',
    description: 'Starts workflow when an authenticated HTTP webhook fires.',
    isTrigger: true,
    defaultData: { label: 'Webhook Trigger' }
  },
  {
    type: 'httpRequest',
    label: 'HTTP Request',
    category: 'integrations',
    description: 'Fetches external APIs with SSRF protection & size limits.',
    defaultData: {
      label: 'HTTP Request',
      method: 'GET',
      url: 'https://jsonplaceholder.typicode.com/posts',
      timeoutMs: 10000
    }
  },
  {
    type: 'aiAgent',
    label: 'Gemini AI Node',
    category: 'ai',
    description: 'Single-turn Gemini prompt with optional JSON schema output.',
    defaultData: {
      label: 'Gemini AI',
      prompt: 'Analyze the input data and provide a concise summary.',
      outputFormat: 'text'
    }
  },
  {
    type: 'autonomousAgent',
    label: 'Autonomous Agent',
    category: 'ai',
    description: 'Multi-step reasoning agent with tool calling and trace logs.',
    defaultData: {
      label: 'Autonomous Agent',
      prompt: 'Analyze the workflow input and use authorized tools to complete the goal.',
      allowedTools: ['get_current_datetime', 'fetch_posts', 'analyze_dataset'],
      maxIterations: 5,
      maxToolCalls: 10,
      timeoutMs: 30000,
      includePreviousContext: true,
      memoryEnabled: false,
      memoryKey: '',
      requireHumanApproval: false
    }
  },
  {
    type: 'condition',
    label: 'Condition',
    category: 'logic',
    description: 'Routes execution into True or False branches.',
    hasConditionHandles: true,
    defaultData: {
      label: 'Condition',
      field: 'data.shouldNotify',
      operator: 'boolean',
      expectedValue: true
    }
  },
  {
    type: 'dataTransform',
    label: 'Data Transform',
    category: 'logic',
    description: 'Extracts, picks, omits, or formats fields from JSON.',
    defaultData: {
      label: 'Data Transform',
      mode: 'extract',
      extractPath: 'data',
      pickFields: [],
      omitFields: [],
      template: ''
    }
  },
  {
    type: 'filter',
    label: 'Filter',
    category: 'logic',
    description: 'Filters an array of items using field operators.',
    defaultData: {
      label: 'Filter Items',
      arrayPath: '',
      field: 'userId',
      operator: 'equals',
      value: 1
    }
  },
  {
    type: 'delay',
    label: 'Delay',
    category: 'logic',
    description: 'Pauses execution for a bounded duration (ms).',
    defaultData: {
      label: 'Delay',
      delayMs: 1000
    }
  },
  {
    type: 'humanApproval',
    label: 'Human Approval',
    category: 'safety',
    description: 'Suspends execution until the owner approves or rejects.',
    defaultData: {
      label: 'Human Approval',
      title: 'Review Before Sending',
      description: 'Confirm payload before continuing downstream execution.',
      actionType: 'external_action',
      expiresInMinutes: 60
    }
  },
  {
    type: 'mcpTool',
    label: 'MCP Tool',
    category: 'integrations',
    description: 'Invokes an authorized tool on a connected MCP server.',
    defaultData: {
      label: 'MCP Tool',
      serverId: '',
      toolName: 'echo_message',
      arguments: { message: 'Hello from workflow' }
    }
  },
  {
    type: 'telegram',
    label: 'Telegram',
    category: 'integrations',
    description: 'Delivers a notification message via Telegram Bot API.',
    defaultData: {
      label: 'Telegram Notify',
      message: ''
    }
  }
];

export const getNodeDefinition = (type) =>
  NODE_DEFINITIONS.find((d) => d.type === type) || NODE_DEFINITIONS[0];

export const getNodePreview = (node) => {
  const data = node.data || {};
  switch (node.type) {
    case 'manualTrigger':
      return data.prompt ? data.prompt.slice(0, 34) : data.label || 'Manual Trigger';
    case 'scheduleTrigger':
      return data.prompt
        ? `${data.cronExpression || '0 9 * * *'} · ${data.prompt.slice(0, 22)}`
        : `${data.cronExpression || '0 9 * * *'} (${data.timezone || 'UTC'})`;
    case 'httpRequest':
      return `${data.method || 'GET'} ${(data.url || '').replace(/^https?:\/\//, '').slice(0, 32)}`;
    case 'aiAgent':
      return `${(data.outputFormat || 'text').toUpperCase()} · ${(data.prompt || '').slice(0, 30)}`;
    case 'autonomousAgent':
      return `${(data.allowedTools || []).length} tools · max ${data.maxIterations || 5} steps`;
    case 'condition':
      return `${data.field || 'field'} ${data.operator || '=='} ${String(data.expectedValue ?? '')}`;
    case 'dataTransform':
      return `Mode: ${data.mode || 'extract'}`;
    case 'filter':
      return `${data.field || 'field'} ${data.operator || 'equals'} ${String(data.value ?? '')}`;
    case 'delay':
      return `Wait ${data.delayMs ?? 1000} ms`;
    case 'humanApproval':
      return data.title || 'Pending owner review';
    case 'mcpTool':
      return data.toolName ? `Tool: ${data.toolName}` : 'Select MCP tool';
    case 'telegram':
      return data.message ? data.message.slice(0, 32) : 'Uses upstream output';
    default:
      return data.label || node.type;
  }
};
