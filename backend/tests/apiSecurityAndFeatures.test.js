import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { encryptSecret, decryptSecret, buildMaskedPreview } from '../src/utils/encryption.js';
import { approveRequest, rejectRequest } from '../src/services/approvalService.js';
import { validateCronAndTimezone } from '../src/services/schedulerService.js';
import { createDemoMcpServer } from '../src/services/mcpDemoServer.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import User from '../src/models/User.js';
import Workflow from '../src/models/Workflow.js';
import Execution from '../src/models/Execution.js';
import ApprovalRequest from '../src/models/ApprovalRequest.js';
import Credential from '../src/models/Credential.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-12345';
process.env.CREDENTIAL_ENCRYPTION_KEY = process.env.CREDENTIAL_ENCRYPTION_KEY || 'test-encryption-key-32bytes-long';

const USER_A = '507f1f77bcf86cd799439011';
const USER_B = '507f1f77bcf86cd799439012';
const ADMIN_ID = '507f1f77bcf86cd799439013';

const tokenFor = (id) => `Bearer ${jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;

const startServer = async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
};

test('Phase H & Auth: RBAC, ownership enforcement, credential encryption, and masked responses', async () => {
  const origUserFindById = User.findById;
  const origWfFindOne = Workflow.findOne;
  const origCredFind = Credential.find;
  const origCredCreate = Credential.create;

  User.findById = async (id) => ({
    _id: id,
    name: id === ADMIN_ID ? 'Admin' : 'User',
    email: 'u@example.com',
    role: id === ADMIN_ID ? 'admin' : 'user'
  });

  // Ownership check: only USER_A owns workflow
  Workflow.findOne = (query) => ({
    select: async () => {
      if (query.owner?.toString() === USER_A) {
        return { _id: query._id, owner: USER_A, name: 'Private Workflow', nodes: [], edges: [] };
      }
      return null;
    }
  });

  const savedCreds = [];
  Credential.create = async (doc) => {
    const created = { _id: '507f1f77bcf86cd799439055', ...doc, createdAt: new Date(), updatedAt: new Date() };
    savedCreds.push(created);
    return created;
  };
  Credential.find = (filter) => ({
    select: () => ({
      sort: () => ({
        skip: () => ({
          limit: () => ({
            lean: async () =>
              savedCreds
                .filter((c) => c.owner === filter.owner)
                .map(({ encryptedData, iv, authTag, ...safe }) => safe)
          })
        })
      })
    })
  });
  Credential.countDocuments = async (filter) => savedCreds.filter((c) => c.owner === filter.owner).length;

  const srv = await startServer();

  try {
    // RBAC check
    const userAdminRes = await fetch(`${srv.baseUrl}/api/auth/admin`, {
      headers: { Authorization: tokenFor(USER_A) }
    });
    assert.equal(userAdminRes.status, 403);

    const adminRes = await fetch(`${srv.baseUrl}/api/auth/admin`, {
      headers: { Authorization: tokenFor(ADMIN_ID) }
    });
    assert.equal(adminRes.status, 200);

    // Ownership isolation check
    const otherUserWfRes = await fetch(`${srv.baseUrl}/api/workflows/507f1f77bcf86cd799439022`, {
      headers: { Authorization: tokenFor(USER_B) }
    });
    assert.equal(otherUserWfRes.status, 404);

    // Encrypted credential storage & masked response
    const createCredRes = await fetch(`${srv.baseUrl}/api/credentials`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: tokenFor(USER_A) },
      body: JSON.stringify({
        name: 'My Telegram Bot',
        provider: 'telegram',
        data: { botToken: '123456:ABC-DEF-SECRET-TOKEN', chatId: '987654321' }
      })
    });
    assert.equal(createCredRes.status, 201);
    const credBody = await createCredRes.json();
    assert.equal(credBody.credential.encryptedData, undefined);
    assert.equal(credBody.credential.iv, undefined);
    assert.ok(!JSON.stringify(credBody).includes('ABC-DEF-SECRET-TOKEN'));

    // Roundtrip encryption verification
    const enc = encryptSecret({ apiKey: 'super-secret-gemini-key' });
    assert.notEqual(enc.encryptedData, 'super-secret-gemini-key');
    assert.deepEqual(decryptSecret(enc), { apiKey: 'super-secret-gemini-key' });
    assert.match(buildMaskedPreview({ apiKey: 'super-secret-gemini-key' }).apiKey, /\*/);

    // Health endpoint check
    const healthRes = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    // Malformed JSON error handling
    const badJsonRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad-json'
    });
    assert.equal(badJsonRes.status, 400);

    // Integrations status distinguishes configured vs untested vs test failed
    const origCredFindOne = Credential.findOne;
    const origCredFindLocal = Credential.find;
    const origGeminiEnv = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    Credential.find = () => ({ select: () => ({ lean: async () => [] }) });
    Credential.findOne = () => ({ select: () => ({ sort: async () => null }) });

    try {
      const intRes = await fetch(`${srv.baseUrl}/api/integrations/status`, {
        headers: { Authorization: tokenFor(USER_A) }
      });
      assert.equal(intRes.status, 200);
      const intBody = await intRes.json();
      assert.equal(intBody.integrations.gemini.configured, false);
      assert.equal(intBody.integrations.gemini.testStatus, 'untested');
      assert.equal(intBody.integrations.http.configured, true);
      assert.equal(intBody.integrations.http.testStatus, 'untested');
      assert.equal(intBody.integrations.serper.configured, false);
      assert.equal(intBody.integrations.serper.testStatus, 'untested');

      const testGeminiRes = await fetch(`${srv.baseUrl}/api/integrations/test/gemini`, {
        method: 'POST',
        headers: { Authorization: tokenFor(USER_A) }
      });
      assert.equal(testGeminiRes.status, 200);
      const testGeminiBody = await testGeminiRes.json();
      assert.equal(testGeminiBody.tested, true);
      assert.equal(testGeminiBody.testStatus, 'failed');

      const testSerperRes = await fetch(`${srv.baseUrl}/api/integrations/test/serper`, {
        method: 'POST',
        headers: { Authorization: tokenFor(USER_A) }
      });
      assert.equal(testSerperRes.status, 200);
      const testSerperBody = await testSerperRes.json();
      assert.equal(testSerperBody.tested, true);
      assert.equal(testSerperBody.testStatus, 'failed');
    } finally {
      Credential.find = origCredFindLocal;
      Credential.findOne = origCredFindOne;
      if (origGeminiEnv !== undefined) process.env.GEMINI_API_KEY = origGeminiEnv;
    }
  } finally {
    await srv.close();
    User.findById = origUserFindById;
    Workflow.findOne = origWfFindOne;
    Credential.find = origCredFind;
    Credential.create = origCredCreate;
  }
});

test('Phase E: Human Approval Security (AI cannot self-approve, duplicate approval prevented, expiration enforced)', async () => {
  // AI / non-user actor cannot approve
  await assert.rejects(
    () =>
      approveRequest({
        ownerId: USER_A,
        approvalId: '507f1f77bcf86cd799439077',
        actorType: 'autonomous_agent'
      }),
    /only an authenticated human user/i
  );

  // Duplicate / already approved prevention
  const origFindOneAndUpdate = ApprovalRequest.findOneAndUpdate;
  const origFindOne = ApprovalRequest.findOne;

  ApprovalRequest.findOneAndUpdate = async () => null;
  ApprovalRequest.findOne = async () => ({
    _id: '507f1f77bcf86cd799439077',
    owner: USER_A,
    status: 'executed',
    expiresAt: new Date(Date.now() + 60000)
  });

  await assert.rejects(
    () =>
      approveRequest({
        ownerId: USER_A,
        approvalId: '507f1f77bcf86cd799439077',
        actorType: 'user'
      }),
    /already been executed/i
  );

  // Expired approval rejection
  ApprovalRequest.findOne = async () => ({
    _id: '507f1f77bcf86cd799439077',
    owner: USER_A,
    status: 'pending',
    expiresAt: new Date(Date.now() - 1000),
    auditLog: [],
    save: async () => {}
  });

  await assert.rejects(
    () =>
      approveRequest({
        ownerId: USER_A,
        approvalId: '507f1f77bcf86cd799439077',
        actorType: 'user'
      }),
    /expired/i
  );

  ApprovalRequest.findOneAndUpdate = origFindOneAndUpdate;
  ApprovalRequest.findOne = origFindOne;
});

test('Phase F & G: Official MCP SDK Demo Server discovery/execution & Cron timezone validation', async () => {
  const server = createDemoMcpServer();
  const client = new Client({ name: 'test-client', version: '1.0.0' }, { capabilities: {} });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await server.connect(serverTransport);
  await client.connect(clientTransport);

  const toolsResult = await client.listTools();
  const toolNames = toolsResult.tools.map((t) => t.name);
  assert.ok(toolNames.includes('echo_message'));
  assert.ok(toolNames.includes('analyze_text_stats'));
  assert.ok(toolNames.includes('hash_sha256'));

  const echoResult = await client.callTool({ name: 'echo_message', arguments: { message: 'hello mcp' } });
  const parsed = JSON.parse(echoResult.content[0].text);
  assert.equal(parsed.echoed, 'hello mcp');

  await client.close();
  await server.close();

  // Cron & timezone validation
  const validCron = validateCronAndTimezone('0 9 * * 1-5', 'America/New_York');
  assert.equal(validCron.valid, true);
  assert.ok(validCron.nextRunAt instanceof Date);

  assert.throws(() => validateCronAndTimezone('invalid-cron', 'UTC'), /invalid cron/i);
  assert.throws(() => validateCronAndTimezone('0 * * * *', 'Invalid/Timezone'), /invalid timezone/i);
});
