import test from 'node:test';
import assert from 'node:assert/strict';
import { runWorkflowExecution } from '../src/services/executionService.js';
import { approveRequest } from '../src/services/approvalService.js';
import { connectMcpServer, executeMcpTool } from '../src/services/mcpService.js';
import Workflow from '../src/models/Workflow.js';
import Execution from '../src/models/Execution.js';
import ApprovalRequest from '../src/models/ApprovalRequest.js';
import Credential from '../src/models/Credential.js';
import McpServerModel from '../src/models/McpServer.js';

const USER_ID = '507f1f77bcf86cd799439011';
const WF_ID = '507f1f77bcf86cd799439022';
const EXEC_ID = '507f1f77bcf86cd799439033';
const APPROVAL_ID = '507f1f77bcf86cd799439044';
const MCP_ID = '507f1f77bcf86cd799439055';

test('Phase E E2E: Workflow suspends at humanApproval node and resumes after human approval', async () => {
  const origWfFindOne = Workflow.findOne;
  const origExecCreate = Execution.create;
  const origExecFindById = Execution.findById;
  const origExecFindOne = Execution.findOne;
  const origExecUpdateOne = Execution.updateOne;
  const origApprovalCreate = ApprovalRequest.create;
  const origApprovalFindOneAndUpdate = ApprovalRequest.findOneAndUpdate;
  const origCredFindOne = Credential.findOne;

  const workflowDoc = {
    _id: WF_ID,
    owner: USER_ID,
    name: 'HITL Flow',
    nodes: [
      { id: 't1', type: 'manualTrigger', data: {} },
      { id: 'h1', type: 'humanApproval', data: { title: 'Approve Step', actionType: 'send_report' } },
      { id: 'd1', type: 'dataTransform', data: { mode: 'template', template: 'Approved! {{approvedActionResult}}' } }
    ],
    edges: [
      { id: 'e1', source: 't1', target: 'h1' },
      { id: 'e2', source: 'h1', target: 'd1' }
    ]
  };

  let executionRecord = null;
  let approvalRecord = null;

  Workflow.findOne = async () => workflowDoc;
  Credential.findOne = () => ({ select: () => ({ sort: async () => null }) });
  Execution.create = async (doc) => {
    executionRecord = {
      _id: EXEC_ID,
      ...doc,
      save: async function () { return this; }
    };
    return executionRecord;
  };
  Execution.findById = () => ({ select: () => ({ lean: async () => executionRecord }) });
  Execution.updateOne = async () => ({});
  Execution.findOne = () => ({
    select: async () => executionRecord
  });
  ApprovalRequest.create = async (doc) => {
    approvalRecord = {
      _id: APPROVAL_ID,
      ...doc,
      save: async function () { return this; }
    };
    return approvalRecord;
  };
  ApprovalRequest.findOneAndUpdate = async (q, update) => {
    Object.assign(approvalRecord, update.$set);
    approvalRecord.auditLog.push(update.$push.auditLog);
    return approvalRecord;
  };

  try {
    const pausedExec = await runWorkflowExecution({ workflowId: WF_ID, userId: USER_ID });
    assert.equal(pausedExec.status, 'waiting_approval');
    assert.equal(pausedExec.pausedNodeId, 'h1');
    assert.equal(approvalRecord.status, 'pending');

    const { approval, execution } = await approveRequest({
      ownerId: USER_ID,
      approvalId: APPROVAL_ID,
      comment: 'Looks good',
      actorType: 'user'
    });

    assert.equal(approval.status, 'executed');
    assert.equal(execution.status, 'success');
    const finalNode = execution.results.find((r) => r.nodeId === 'd1');
    assert.equal(finalNode.status, 'success');
    assert.match(finalNode.output.text, /Approved!/);

    // Also verify graceful handling (no 500 crash) when a resumed downstream node fails
    const failingWf = {
      ...workflowDoc,
      nodes: [
        { id: 't1', type: 'manualTrigger', data: {} },
        { id: 'h1', type: 'humanApproval', data: { title: 'Approve Step', actionType: 'send_report' } },
        { id: 'c1', type: 'condition', data: { field: 'nonexistent.field', operator: 'equals', expectedValue: true } }
      ],
      edges: [
        { id: 'e1', source: 't1', target: 'h1' },
        { id: 'e2', source: 'h1', target: 'c1' }
      ]
    };
    Workflow.findOne = async () => failingWf;
    const pausedFailExec = await runWorkflowExecution({ workflowId: WF_ID, userId: USER_ID });
    assert.equal(pausedFailExec.status, 'waiting_approval');
    const failResumed = await approveRequest({
      ownerId: USER_ID,
      approvalId: APPROVAL_ID,
      comment: 'Proceed',
      actorType: 'user'
    });
    assert.equal(failResumed.approval.status, 'executed');
    assert.equal(failResumed.execution.status, 'failed');
    assert.ok(failResumed.execution.error);
  } finally {
    Workflow.findOne = origWfFindOne;
    Execution.create = origExecCreate;
    Execution.findById = origExecFindById;
    Execution.findOne = origExecFindOne;
    Execution.updateOne = origExecUpdateOne;
    ApprovalRequest.create = origApprovalCreate;
    ApprovalRequest.findOneAndUpdate = origApprovalFindOneAndUpdate;
    Credential.findOne = origCredFindOne;
  }
});

test('Phase F Security: MCP server enforces allowedTools whitelist and logs executions', async () => {
  const origMcpFindOne = McpServerModel.findOne;

  const mcpDoc = {
    _id: MCP_ID,
    owner: USER_ID,
    name: 'Local Demo MCP Server',
    transport: 'builtin_demo',
    trusted: true,
    allowedTools: ['echo_message'],
    status: 'disconnected',
    discoveredTools: [],
    executionLogs: [],
    save: async function () { return this; }
  };

  McpServerModel.findOne = async (q) => {
    if (q._id?.toString() === MCP_ID && q.owner?.toString() === USER_ID) {
      return mcpDoc;
    }
    return null;
  };

  try {
    await connectMcpServer({ ownerId: USER_ID, serverId: MCP_ID });
    assert.equal(mcpDoc.status, 'connected');
    assert.ok(mcpDoc.discoveredTools.length >= 4);

    // Permitted MCP tool succeeds
    const res = await executeMcpTool({
      serverId: MCP_ID,
      toolName: 'echo_message',
      arguments: { message: 'secure mcp' },
      ownerId: USER_ID
    });
    assert.equal(res.output.echoed, 'secure mcp');

    // Disallowed MCP tool (hash_sha256 is on demo server, but NOT in allowedTools) is denied
    await assert.rejects(
      () =>
        executeMcpTool({
          serverId: MCP_ID,
          toolName: 'hash_sha256',
          arguments: { input: 'secret' },
          ownerId: USER_ID
        }),
      /not in the server's allowedTools list/i
    );
    assert.ok(mcpDoc.executionLogs.some((l) => l.status === 'denied' && l.toolName === 'hash_sha256'));
  } finally {
    McpServerModel.findOne = origMcpFindOne;
  }
});
