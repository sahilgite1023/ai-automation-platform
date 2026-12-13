import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { runAgent } from '../src/services/agentService.js';
import { executeWorkflow } from '../src/services/workflowEngine.js';
import { executeTool, validateAllowedTools } from '../src/tools/toolRegistry.js';
import Workflow from '../src/models/Workflow.js';
import Execution from '../src/models/Execution.js';
import User from '../src/models/User.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-12345';

const USER_ID = '507f1f77bcf86cd799439011';
const WORKFLOW_ID = '507f1f77bcf86cd799439022';

const makeAuthHeader = (userId = USER_ID) => {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `Bearer ${token}`;
};

const startTestServer = async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
};

test('Phase A Regression: PUT /api/workflows/:id rejects restricted, unknown, and empty allowedTools', async () => {
  const origUserFindById = User.findById;
  const origWfFindOne = Workflow.findOne;
  const origWfFindOneAndUpdate = Workflow.findOneAndUpdate;

  User.findById = async (id) => ({ _id: id, name: 'Tester', email: 't@example.com', role: 'user' });
  Workflow.findOne = (q) => ({
    select: async () => ({
      _id: WORKFLOW_ID,
      owner: USER_ID,
      name: 'Existing',
      nodes: [],
      edges: []
    })
  });
  Workflow.findOneAndUpdate = (q, update) => ({
    select: async () => ({
      _id: WORKFLOW_ID,
      owner: USER_ID,
      ...update.$set
    })
  });

  const srv = await startTestServer();
  const auth = makeAuthHeader();

  try {
    // 1. Restricted tool: prepare_telegram_message MUST return 400 (not 200!)
    const restrictedRes = await fetch(`${srv.baseUrl}/api/workflows/${WORKFLOW_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({
        name: 'Restricted Tool Test',
        nodes: [
          { id: 'n1', type: 'manualTrigger', data: {} },
          { id: 'n2', type: 'autonomousAgent', data: { prompt: 'Test', allowedTools: ['prepare_telegram_message'] } }
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
      })
    });
    assert.equal(restrictedRes.status, 400);
    const restrictedBody = await restrictedRes.json();
    assert.match(restrictedBody.message, /unauthorized agent tool/i);

    // 2. Unknown tool MUST return 400
    const unknownRes = await fetch(`${srv.baseUrl}/api/workflows/${WORKFLOW_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({
        name: 'Unknown Tool Test',
        nodes: [
          { id: 'n1', type: 'manualTrigger', data: {} },
          { id: 'n2', type: 'autonomousAgent', data: { prompt: 'Test', allowedTools: ['evil_shell_tool'] } }
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
      })
    });
    assert.equal(unknownRes.status, 400);

    // 3. Empty tool array MUST return 400
    const emptyRes = await fetch(`${srv.baseUrl}/api/workflows/${WORKFLOW_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({
        name: 'Empty Tool Array Test',
        nodes: [
          { id: 'n1', type: 'manualTrigger', data: {} },
          { id: 'n2', type: 'autonomousAgent', data: { prompt: 'Test', allowedTools: [] } }
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
      })
    });
    assert.equal(emptyRes.status, 400);

    // 4. Permitted tools MUST return 200
    const permittedRes = await fetch(`${srv.baseUrl}/api/workflows/${WORKFLOW_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({
        name: 'Permitted Tools Test',
        nodes: [
          { id: 'n1', type: 'manualTrigger', data: {} },
          { id: 'n2', type: 'autonomousAgent', data: { prompt: 'Add 2+2', allowedTools: ['add_numbers', 'multiply_numbers'] } }
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
      })
    });
    assert.equal(permittedRes.status, 200);

    // 5. Duplicate permitted tools MUST succeed (200) and deduplicate cleanly
    const dupRes = await fetch(`${srv.baseUrl}/api/workflows/${WORKFLOW_ID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({
        name: 'Duplicate Tools Test',
        nodes: [
          { id: 'n1', type: 'manualTrigger', data: {} },
          { id: 'n2', type: 'autonomousAgent', data: { prompt: 'Add 2+2', allowedTools: ['add_numbers', 'add_numbers'] } }
        ],
        edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
      })
    });
    assert.equal(dupRes.status, 200);
  } finally {
    await srv.close();
    User.findById = origUserFindById;
    Workflow.findOne = origWfFindOne;
    Workflow.findOneAndUpdate = origWfFindOneAndUpdate;
  }
});

test('Phase A Regression: Unauthorized tools are rejected BEFORE Gemini is called (even on unreachable branches or direct runAgent)', async () => {
  let geminiCallCount = 0;
  const mockAiClient = {
    interactions: {
      create: async (params) => {
        geminiCallCount += 1;
        return {
          output_text: 'Mock response',
          steps: [],
          usage: { total_input_tokens: 10, total_output_tokens: 5, total_tokens: 15 }
        };
      }
    }
  };

  // Direct runAgent with restricted tool
  await assert.rejects(
    () => runAgent('Send telegram', ['prepare_telegram_message'], { aiClient: mockAiClient }),
    /unauthorized agent tool/i
  );
  assert.equal(geminiCallCount, 0);

  // Direct runAgent with unknown tool
  await assert.rejects(
    () => runAgent('Run unknown', ['nonexistent_tool'], { aiClient: mockAiClient }),
    /unauthorized agent tool/i
  );
  assert.equal(geminiCallCount, 0);

  // Direct runAgent with empty array
  await assert.rejects(
    () => runAgent('Run empty', [], { aiClient: mockAiClient }),
    /valid tools array/i
  );
  assert.equal(geminiCallCount, 0);

  // Workflow execution with restricted tool on a FALSE condition branch must STILL reject before executing
  await assert.rejects(
    () =>
      executeWorkflow(
        [
          { id: 'n1', type: 'manualTrigger', data: {} },
          { id: 'n2', type: 'condition', data: { field: 'triggeredBy', operator: 'equals', expectedValue: 'never_matches' } },
          { id: 'n3', type: 'autonomousAgent', data: { prompt: 'Test', allowedTools: ['prepare_telegram_message'] } }
        ],
        [
          { id: 'e1', source: 'n1', target: 'n2' },
          { id: 'e2', source: 'n2', target: 'n3', sourceHandle: 'true' }
        ],
        { aiClient: mockAiClient }
      ),
    /unauthorized agent tool/i
  );
  assert.equal(geminiCallCount, 0);

  // Execute POST /api/workflows/:id/execute with restricted tool -> HTTP 400
  const origUserFindById = User.findById;
  const origWfFindOne = Workflow.findOne;
  const origExecCreate = Execution.create;

  User.findById = async (id) => ({ _id: id, name: 'Tester', email: 't@example.com', role: 'user' });
  Workflow.findOne = async () => ({
    _id: WORKFLOW_ID,
    owner: USER_ID,
    nodes: [
      { id: 'n1', type: 'manualTrigger', data: {} },
      { id: 'n2', type: 'autonomousAgent', data: { prompt: 'hi', allowedTools: ['prepare_telegram_message'] } }
    ],
    edges: [{ id: 'e1', source: 'n1', target: 'n2' }]
  });
  Execution.create = async (d) => ({ _id: '507f1f77bcf86cd799439099', ...d, save: async () => {} });

  const srv = await startTestServer();
  try {
    const execRes = await fetch(`${srv.baseUrl}/api/workflows/${WORKFLOW_ID}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: makeAuthHeader() }
    });
    assert.equal(execRes.status, 400);
    const body = await execRes.json();
    assert.match(body.message, /unauthorized agent tool/i);
  } finally {
    await srv.close();
    User.findById = origUserFindById;
    Workflow.findOne = origWfFindOne;
    Execution.create = origExecCreate;
  }
});

test('Phase B: Autonomous Agent executes permitted deduplicated tools, tracks tokens/trace, retries transient errors, and enforces limits', async () => {
  // Verify deduplication
  assert.deepEqual(validateAllowedTools(['add_numbers', 'add_numbers', 'multiply_numbers']), [
    'add_numbers',
    'multiply_numbers'
  ]);

  let callCount = 0;
  let capturedToolsArg = null;
  const mockAiClient = {
    interactions: {
      create: async (params) => {
        callCount += 1;
        capturedToolsArg = params.tools;
        // Simulate transient 429 on first call, succeed on retry
        if (callCount === 1) {
          const err = new Error('Rate limit');
          err.status = 429;
          throw err;
        }
        if (callCount === 2) {
          return {
            steps: [
              {
                type: 'function_call',
                id: 'call_1',
                name: 'add_numbers',
                arguments: { a: 12, b: 30 }
              }
            ],
            usage: { total_input_tokens: 100, total_output_tokens: 20, total_tokens: 120 }
          };
        }
        return {
          output_text: 'The sum of 12 and 30 is 42.',
          steps: [],
          usage: { total_input_tokens: 140, total_output_tokens: 15, total_tokens: 155 }
        };
      }
    }
  };

  const result = await runAgent('Add 12 and 30', ['add_numbers', 'add_numbers'], {
    previousOutput: { source: 'manual', seed: 12 },
    aiClient: mockAiClient,
    maxIterations: 4,
    maxToolCalls: 5
  });

  assert.equal(capturedToolsArg.length, 1);
  assert.equal(capturedToolsArg[0].name, 'add_numbers');
  assert.equal(result.stopReason, 'completed');
  assert.equal(result.totalToolCalls, 1);
  assert.equal(result.toolExecutions[0].result.result, 42);
  assert.equal(result.tokenUsage.totalTokens, 275);
  assert.equal(result.trace.length, 2);

  // Enforce maxIterations limit
  const loopingAi = {
    interactions: {
      create: async () => ({
        steps: [{ type: 'function_call', id: 'c', name: 'add_numbers', arguments: { a: 1, b: 1 } }]
      })
    }
  };
  await assert.rejects(
    () => runAgent('Loop forever', ['add_numbers'], { aiClient: loopingAi, maxIterations: 2 }),
    /maximum iterations/i
  );

  // Invalid tool arguments rejected
  await assert.rejects(() => executeTool('add_numbers', { a: 'bad', b: 2 }), /invalid tool arguments/i);
  await assert.rejects(() => executeTool('divide_numbers', { a: 10, b: 0 }), /division by zero/i);
});
