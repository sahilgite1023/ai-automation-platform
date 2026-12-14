import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWorkflow, getExecutionOrder } from '../src/services/workflowEngine.js';
import {
  buildExperienceQueryClause,
  buildSerperRoleExpr,
  executeTool,
  extractKeywordMatchTokens,
  getDefaultPermittedToolNames,
  isExperienceMismatch,
  JOB_FEED_EXTRACTORS,
  matchesLocationFilter,
  parseLocationTokens
} from '../src/tools/toolRegistry.js';
import { fitTelegramMessage, TELEGRAM_MAX_LENGTH } from '../src/services/telegramService.js';
import { validateExternalUrl } from '../src/utils/urlSecurity.js';

test('Phase C & D: Topological sort, circular dependency detection, and invalid edges', async () => {
  const order = getExecutionOrder(
    [
      { id: 'n3', type: 'telegram' },
      { id: 'n1', type: 'manualTrigger' },
      { id: 'n2', type: 'dataTransform' }
    ],
    [
      { id: 'e1', source: 'n1', target: 'n2' },
      { id: 'e2', source: 'n2', target: 'n3' }
    ]
  );
  assert.deepEqual(order, ['n1', 'n2', 'n3']);

  assert.throws(
    () =>
      getExecutionOrder(
        [{ id: 'a' }, { id: 'b' }],
        [
          { id: 'e1', source: 'a', target: 'b' },
          { id: 'e2', source: 'b', target: 'a' }
        ]
      ),
    /circular dependency/i
  );

  assert.throws(
    () => getExecutionOrder([{ id: 'a' }], [{ id: 'e1', source: 'a', target: 'missing' }]),
    /invalid edge connection/i
  );
});

test('Phase D: Conditional branching, multi-branch execution, skipped node tracking, and node durations', async () => {
  const outcome = await executeWorkflow(
    [
      { id: 't1', type: 'manualTrigger', data: { label: 'Start' } },
      {
        id: 'd1',
        type: 'dataTransform',
        data: {
          mode: 'pick',
          pickFields: ['score', 'status']
        }
      },
      {
        id: 'c1',
        type: 'condition',
        data: { field: 'score', operator: 'gt', expectedValue: 80 }
      },
      { id: 'high', type: 'dataTransform', data: { mode: 'template', template: 'High: {{score}}' } },
      { id: 'low', type: 'dataTransform', data: { mode: 'template', template: 'Low: {{score}}' } },
      {
        id: 'branch2',
        type: 'filter',
        data: { field: 'active', operator: 'equals', value: true }
      }
    ],
    [
      { id: 'e1', source: 't1', target: 'd1' },
      { id: 'e2', source: 'd1', target: 'c1' },
      { id: 'e3', source: 'c1', target: 'high', sourceHandle: 'true' },
      { id: 'e4', source: 'c1', target: 'low', sourceHandle: 'false' },
      { id: 'e5', source: 't1', target: 'branch2' }
    ],
    {
      detailed: true,
      triggerPayload: null
    }
  ).catch((e) => e);

  // t1 outputs { triggeredBy: 'manual', ... }, so d1 pickFields=['score','status'] produces {} -> condition field not found.
  // Let's test with a real payload passed through dataTransform -> condition!
  assert.ok(outcome instanceof Error);

  const validOutcome = await executeWorkflow(
    [
      { id: 't1', type: 'webhookTrigger', data: { label: 'Webhook' } },
      { id: 'd1', type: 'dataTransform', data: { mode: 'extract', extractPath: 'payload' } },
      { id: 'c1', type: 'condition', data: { field: 'data.score', operator: 'gt', expectedValue: 80 } },
      { id: 'high', type: 'dataTransform', data: { mode: 'template', template: 'High:{{data.score}}' } },
      { id: 'low', type: 'dataTransform', data: { mode: 'template', template: 'Low:{{data.score}}' } },
      { id: 'f1', type: 'filter', data: { arrayPath: 'payload.items', field: 'ok', operator: 'equals', value: true } }
    ],
    [
      { id: 'e1', source: 't1', target: 'd1' },
      { id: 'e2', source: 'd1', target: 'c1' },
      { id: 'e3', source: 'c1', target: 'high', sourceHandle: 'true' },
      { id: 'e4', source: 'c1', target: 'low', sourceHandle: 'false' },
      { id: 'e5', source: 't1', target: 'f1' }
    ],
    {
      detailed: true,
      triggerPayload: {
        score: 92,
        items: [
          { id: 1, ok: true },
          { id: 2, ok: false },
          { id: 3, ok: true }
        ]
      }
    }
  );

  assert.equal(validOutcome.status, 'success');
  const highRes = validOutcome.results.find((r) => r.nodeId === 'high');
  const lowRes = validOutcome.results.find((r) => r.nodeId === 'low');
  const filterRes = validOutcome.results.find((r) => r.nodeId === 'f1');

  assert.equal(highRes.status, 'success');
  assert.equal(highRes.output.text, 'High:92');
  assert.equal(lowRes.status, 'skipped');
  assert.equal(filterRes.status, 'success');
  assert.equal(filterRes.output.matchedCount, 2);
  assert.equal(typeof highRes.duration, 'number');
  assert.equal(validOutcome.progress.percentage, 100);
});

test('Phase C: Expanded Tool Registry & SSRF Protection', async () => {
  const stats = await executeTool('calculate_statistics', { numbers: [10, 20, 30, 40] });
  assert.equal(stats.sum, 100);
  assert.equal(stats.average, 25);
  assert.equal(stats.median, 25);

  const filtered = await executeTool('filter_data', {
    items: [
      { name: 'alpha', count: 5 },
      { name: 'beta', count: 15 }
    ],
    field: 'count',
    operator: 'gt',
    value: 10
  });
  assert.equal(filtered.matchedCount, 1);
  assert.equal(filtered.items[0].name, 'beta');

  const analysis = await executeTool('analyze_dataset', {
    records: [
      { dept: 'eng', cost: 100 },
      { dept: 'eng', cost: 200 },
      { dept: 'ops', cost: 50 }
    ],
    numericField: 'cost',
    groupByField: 'dept'
  });
  assert.equal(analysis.totalRecords, 3);
  assert.equal(analysis.numericStats.sum, 350);
  assert.equal(analysis.groups.eng, 2);

  // Recursion limit check on execute_workflow tool
  await assert.rejects(
    () =>
      executeTool(
        'execute_workflow',
        { workflowId: '507f1f77bcf86cd799439011' },
        { userId: 'u1', recursionDepth: 3, maxRecursionDepth: 3 }
      ),
    /recursion limit/i
  );

  // SSRF URL protection checks
  await assert.rejects(() => validateExternalUrl('http://127.0.0.1:8080/secret'), /private|loopback/i);
  await assert.rejects(() => validateExternalUrl('http://169.254.169.254/latest/meta-data'), /internal|restricted|private/i);
  await assert.rejects(() => validateExternalUrl('http://localhost:5000/api'), /internal|restricted/i);
  await assert.rejects(() => validateExternalUrl('file:///etc/passwd'), /HTTP and HTTPS/i);
  await assert.rejects(() => validateExternalUrl('https://user:pass@example.com'), /embedded credentials/i);

  // Telegram packing & fetch_job_openings registration checks
  assert.ok(getDefaultPermittedToolNames().includes('fetch_job_openings'));

  const entries = Array.from({ length: 60 }, (_, i) =>
    `${i + 1}. Software Engineer @ Acme-${i + 1} (Remote)\nhttps://jobs.example.com/opening/${i + 1}?ref=original`
  ).join('\n\n');
  const fitted = fitTelegramMessage(entries, TELEGRAM_MAX_LENGTH);
  assert.equal(fitted.truncated, true);
  assert.ok(fitted.text.length <= TELEGRAM_MAX_LENGTH);
  // Ensure every included URL is complete and not cut mid-query
  const includedUrls = fitted.text.match(/https:\/\/jobs\.example\.com\/opening\/\d+\?ref=original/g) || [];
  assert.ok(includedUrls.length >= 25);
  assert.ok(!fitted.text.includes('?ref=orig\n'));

  // Serper, SerpAPI Google Jobs, and JSearch extractors preserve original apply URLs & portal names
  const serperExtracted = JOB_FEED_EXTRACTORS.serper({
    organic: [
      {
        title: 'Frontend Engineer - Acme Corp | LinkedIn',
        link: 'https://www.linkedin.com/jobs/view/123456789/',
        snippet: 'Remote · React, Node.js'
      }
    ]
  });
  assert.equal(serperExtracted[0].source, 'LinkedIn');
  assert.equal(serperExtracted[0].url, 'https://www.linkedin.com/jobs/view/123456789/');

  const serpapiExtracted = JOB_FEED_EXTRACTORS.serpapi({
    jobs_results: [
      {
        title: 'Backend Node Developer',
        company_name: 'BetaTech',
        location: 'Bengaluru, India',
        via: 'via Naukri.com',
        apply_options: [{ link: 'https://www.naukri.com/job-listings-backend-123' }]
      }
    ]
  });
  assert.equal(serpapiExtracted[0].url, 'https://www.naukri.com/job-listings-backend-123');
  assert.equal(serpapiExtracted[0].company, 'BetaTech');

  const jsearchExtracted = JOB_FEED_EXTRACTORS.jsearch({
    data: [
      {
        job_title: 'Full Stack Intern',
        employer_name: 'StartupX',
        job_city: 'Pune',
        job_country: 'IN',
        job_publisher: 'Wellfound',
        job_apply_link: 'https://wellfound.com/jobs/99999'
      }
    ]
  });
  assert.equal(jsearchExtracted[0].source, 'Wellfound');
  assert.equal(jsearchExtracted[0].url, 'https://wellfound.com/jobs/99999');

  // Experience query builder & junior/fresher mismatch filter
  assert.match(buildExperienceQueryClause('0-2 years'), /fresher/i);
  assert.equal(buildExperienceQueryClause('3-5 years'), '"3-5 years"');
  assert.equal(isExperienceMismatch('Principal Staff Engineer', 'fresher'), true);
  assert.equal(isExperienceMismatch('Junior Associate Software Engineer', '0-1 years'), false);

  // Trigger nodes emit configured or runtime userPrompt for downstream job/AI agents
  const configuredTriggerRun = await executeWorkflow(
    [
      {
        id: 't1',
        type: 'scheduleTrigger',
        data: { cronExpression: '0 9 * * *', timezone: 'Asia/Kolkata', prompt: 'Find React jobs 0-2 yrs' }
      }
    ],
    [],
    { detailed: true }
  );
  assert.equal(configuredTriggerRun.results[0].output.userPrompt, 'Find React jobs 0-2 yrs');

  const runtimeOverrideRun = await executeWorkflow(
    [
      {
        id: 't1',
        type: 'scheduleTrigger',
        data: { cronExpression: '0 9 * * *', timezone: 'Asia/Kolkata', prompt: 'Default prompt' }
      }
    ],
    [],
    { detailed: true, triggerPayload: { prompt: 'Override: Python backend 2-4 years in Pune' } }
  );
  assert.equal(
    runtimeOverrideRun.results[0].output.userPrompt,
    'Override: Python backend 2-4 years in Pune'
  );

  // Multi-location OR matching & token extraction prevent empty "India, Remote" filter misses
  const locTokens = parseLocationTokens('India, Remote');
  assert.deepEqual(locTokens, ['india', 'remote']);
  assert.equal(matchesLocationFilter('Worldwide', locTokens), true);
  assert.equal(matchesLocationFilter('Bengaluru, India', locTokens), true);
  assert.equal(matchesLocationFilter('Germany Only', ['india', 'pune']), false);

  const kwTokens = extractKeywordMatchTokens('Software Developer Intern, AI/GenAI Intern');
  assert.ok(kwTokens.includes('react') === false);
  assert.ok(kwTokens.includes('ai') && kwTokens.includes('genai') && kwTokens.includes('intern'));
  assert.equal(
    buildSerperRoleExpr(['backend node.js intern', 'ai/genai intern']),
    '("backend node.js intern" OR "ai" OR "genai intern")'
  );

  // Google redirect links returned by Serper (/goto?url=...) unwrap direct URLs or preserve https://.../goto?url=CAES... safely
  const wrappedSerper = JOB_FEED_EXTRACTORS.serper({
    organic: [
      {
        title: 'MERN Stack Intern - StartupY | Internshala',
        link: 'https://www.google.com/goto?url=https%3A%2F%2Finternshala.com%2Finternship%2Fdetail%2Fmern-123',
        snippet: 'Pune · 0-1 years'
      },
      {
        title: 'Software Developer Intern at AINexTech LLP - Jobs',
        link: 'https://www.google.com/goto?url=CAESxAEBxCJF1zYSZ05q74fDWyspjha0MockToken12345',
        snippet: 'Mumbai · 0-1 years'
      }
    ]
  });
  assert.equal(wrappedSerper[0].source, 'Internshala');
  assert.equal(wrappedSerper[0].url, 'https://internshala.com/internship/detail/mern-123');
  assert.equal(wrappedSerper[1].company, 'AINexTech LLP');
  assert.ok(wrappedSerper[1].url.startsWith('https://www.google.com/goto?url=CAES'));
});
