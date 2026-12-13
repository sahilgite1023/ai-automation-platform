import mongoose from 'mongoose';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import McpServerModel from '../models/McpServer.js';
import { createDemoMcpServer } from './mcpDemoServer.js';
import { validateExternalUrl } from '../utils/urlSecurity.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';

// Active in-process client/transport sessions keyed by serverId string
const activeSessions = new Map();

const MAX_LOG_ENTRIES = 50;

const parseToolContent = (result) => {
  if (!result || !Array.isArray(result.content)) {
    return result;
  }
  const textParts = result.content
    .filter((item) => item.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text);

  if (textParts.length === 1) {
    try {
      return JSON.parse(textParts[0]);
    } catch {
      return { text: textParts[0] };
    }
  }
  return { content: result.content };
};

export const ensureDefaultDemoMcpServer = async (ownerId) => {
  const existing = await McpServerModel.findOne({
    owner: ownerId,
    transport: 'builtin_demo'
  });
  if (existing) return existing;

  return McpServerModel.create({
    owner: ownerId,
    name: 'Local Demo MCP Server',
    description: 'Built-in Model Context Protocol demonstration server with safe utility tools.',
    transport: 'builtin_demo',
    trusted: true,
    allowedTools: ['echo_message', 'analyze_text_stats', 'hash_sha256', 'lookup_demo_kb'],
    status: 'disconnected'
  });
};

export const createMcpServerConfig = async ({
  ownerId,
  name,
  description = '',
  transport,
  endpointUrl = '',
  allowedTools = []
}) => {
  if (typeof name !== 'string' || !name.trim()) {
    throw new ValidationError('MCP server name is required');
  }
  if (!['builtin_demo', 'http_sse'].includes(transport)) {
    throw new ValidationError('Only builtin_demo or http_sse transports are allowed (stdio command execution is disabled for security)');
  }

  let cleanUrl = '';
  if (transport === 'http_sse') {
    const parsed = await validateExternalUrl(endpointUrl);
    cleanUrl = parsed.toString();
  }

  const sanitizedAllowed = Array.isArray(allowedTools)
    ? [...new Set(allowedTools.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()))]
    : [];

  return McpServerModel.create({
    owner: ownerId,
    name: name.trim(),
    description: String(description || '').trim(),
    transport,
    endpointUrl: cleanUrl,
    allowedTools: sanitizedAllowed,
    trusted: true,
    status: 'disconnected'
  });
};

export const listMcpServers = async (ownerId) => {
  await ensureDefaultDemoMcpServer(ownerId);
  return McpServerModel.find({ owner: ownerId }).sort({ createdAt: 1 }).lean();
};

export const connectMcpServer = async ({ ownerId, serverId, timeoutMs = 10000 }) => {
  if (!mongoose.isObjectIdOrHexString(serverId)) {
    throw new ValidationError('Invalid MCP server ID');
  }

  const serverDoc = await McpServerModel.findOne({ _id: serverId, owner: ownerId });
  if (!serverDoc) {
    throw new NotFoundError('MCP server not found');
  }

  if (!serverDoc.trusted) {
    throw new ForbiddenError('Untrusted MCP server cannot be connected');
  }

  // Close existing session if present
  await disconnectMcpServer({ ownerId, serverId }).catch(() => {});

  const client = new Client(
    { name: 'ai-automation-platform', version: '1.0.0' },
    { capabilities: {} }
  );

  let serverInstance = null;
  let transport;

  try {
    if (serverDoc.transport === 'builtin_demo') {
      serverInstance = createDemoMcpServer();
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await serverInstance.connect(serverTransport);
      transport = clientTransport;
    } else if (serverDoc.transport === 'http_sse') {
      const parsed = await validateExternalUrl(serverDoc.endpointUrl);
      transport = new StreamableHTTPClientTransport(parsed);
    } else {
      throw new ValidationError(`Unsupported MCP transport: ${serverDoc.transport}`);
    }

    await Promise.race([
      client.connect(transport),
      new Promise((_, reject) => setTimeout(() => reject(new Error('MCP connection timed out')), timeoutMs))
    ]);

    const toolsList = await Promise.race([
      client.listTools(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('MCP tool discovery timed out')), timeoutMs))
    ]);

    const discovered = (toolsList?.tools || []).map((t) => ({
      name: t.name,
      description: t.description || '',
      inputSchema: t.inputSchema || {}
    }));

    activeSessions.set(serverId.toString(), {
      client,
      transport,
      serverInstance,
      ownerId: ownerId.toString()
    });

    serverDoc.status = 'connected';
    serverDoc.lastError = null;
    serverDoc.lastConnectedAt = new Date();
    serverDoc.discoveredTools = discovered;

    if (serverDoc.allowedTools.length === 0 && serverDoc.transport === 'builtin_demo') {
      serverDoc.allowedTools = discovered.map((t) => t.name);
    }

    await serverDoc.save();
    return serverDoc;
  } catch (error) {
    await client.close().catch(() => {});
    await serverInstance?.close().catch(() => {});
    serverDoc.status = 'error';
    serverDoc.lastError = error.message || 'Failed to connect MCP server';
    await serverDoc.save();
    throw error;
  }
};

export const disconnectMcpServer = async ({ ownerId, serverId }) => {
  if (!mongoose.isObjectIdOrHexString(serverId)) {
    throw new ValidationError('Invalid MCP server ID');
  }

  const serverDoc = await McpServerModel.findOne({ _id: serverId, owner: ownerId });
  if (!serverDoc) {
    throw new NotFoundError('MCP server not found');
  }

  const session = activeSessions.get(serverId.toString());
  if (session) {
    await session.client.close().catch(() => {});
    await session.serverInstance?.close().catch(() => {});
    activeSessions.delete(serverId.toString());
  }

  serverDoc.status = 'disconnected';
  await serverDoc.save();
  return serverDoc;
};

export const updateMcpServerPermissions = async ({ ownerId, serverId, allowedTools, trusted }) => {
  if (!mongoose.isObjectIdOrHexString(serverId)) {
    throw new ValidationError('Invalid MCP server ID');
  }

  const serverDoc = await McpServerModel.findOne({ _id: serverId, owner: ownerId });
  if (!serverDoc) {
    throw new NotFoundError('MCP server not found');
  }

  if (Array.isArray(allowedTools)) {
    serverDoc.allowedTools = [
      ...new Set(allowedTools.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()))
    ];
  }
  if (typeof trusted === 'boolean') {
    serverDoc.trusted = trusted;
  }

  await serverDoc.save();
  return serverDoc;
};

export const deleteMcpServer = async ({ ownerId, serverId }) => {
  if (!mongoose.isObjectIdOrHexString(serverId)) {
    throw new ValidationError('Invalid MCP server ID');
  }
  await disconnectMcpServer({ ownerId, serverId }).catch(() => {});
  const deleted = await McpServerModel.findOneAndDelete({ _id: serverId, owner: ownerId });
  if (!deleted) {
    throw new NotFoundError('MCP server not found');
  }
  return true;
};

const appendMcpLog = async (serverDoc, logEntry) => {
  serverDoc.executionLogs.push(logEntry);
  if (serverDoc.executionLogs.length > MAX_LOG_ENTRIES) {
    serverDoc.executionLogs = serverDoc.executionLogs.slice(-MAX_LOG_ENTRIES);
  }
  await serverDoc.save().catch(() => {});
};

/**
 * Executes an authorized MCP tool after validating ownership, trust, connection, and tool whitelist.
 */
export const executeMcpTool = async ({ serverId, toolName, arguments: toolArgs = {}, ownerId, timeoutMs = 10000 }) => {
  if (!mongoose.isObjectIdOrHexString(serverId)) {
    throw new ValidationError('Invalid MCP server ID');
  }

  const serverDoc = await McpServerModel.findOne({ _id: serverId, owner: ownerId });
  if (!serverDoc) {
    throw new NotFoundError('MCP server not found');
  }

  if (!serverDoc.trusted) {
    await appendMcpLog(serverDoc, {
      toolName,
      status: 'denied',
      durationMs: 0,
      error: 'Untrusted MCP server'
    });
    throw new ForbiddenError('MCP server is not trusted');
  }

  if (!serverDoc.allowedTools.includes(toolName)) {
    await appendMcpLog(serverDoc, {
      toolName,
      status: 'denied',
      durationMs: 0,
      error: `Tool "${toolName}" is not permitted on this MCP server`
    });
    throw new ForbiddenError(`MCP tool "${toolName}" is not in the server's allowedTools list`);
  }

  let session = activeSessions.get(serverId.toString());
  if (!session) {
    // Auto-connect only if server status was connected or it is builtin_demo
    if (serverDoc.status === 'connected' || serverDoc.transport === 'builtin_demo') {
      await connectMcpServer({ ownerId, serverId });
      session = activeSessions.get(serverId.toString());
    }
  }

  if (!session) {
    throw new ValidationError('MCP server is disconnected. Connect the server before invoking tools.');
  }

  const start = Date.now();
  try {
    const result = await Promise.race([
      session.client.callTool({
        name: toolName,
        arguments: toolArgs && typeof toolArgs === 'object' ? toolArgs : {}
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('MCP tool execution timed out')), timeoutMs))
    ]);

    const durationMs = Date.now() - start;
    if (result?.isError) {
      const errText = JSON.stringify(parseToolContent(result));
      await appendMcpLog(serverDoc, {
        toolName,
        status: 'error',
        durationMs,
        error: errText
      });
      throw new Error(`MCP tool error: ${errText}`);
    }

    await appendMcpLog(serverDoc, {
      toolName,
      status: 'success',
      durationMs
    });

    return {
      serverId: serverDoc._id,
      serverName: serverDoc.name,
      toolName,
      durationMs,
      output: parseToolContent(result)
    };
  } catch (error) {
    const durationMs = Date.now() - start;
    await appendMcpLog(serverDoc, {
      toolName,
      status: 'error',
      durationMs,
      error: error.message
    });
    throw error;
  }
};
