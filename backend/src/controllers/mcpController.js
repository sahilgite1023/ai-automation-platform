import {
  connectMcpServer,
  createMcpServerConfig,
  deleteMcpServer,
  disconnectMcpServer,
  executeMcpTool,
  listMcpServers,
  updateMcpServerPermissions
} from '../services/mcpService.js';

export const getMcpServers = async (req, res, next) => {
  try {
    const servers = await listMcpServers(req.user._id);
    return res.status(200).json({ servers });
  } catch (error) {
    return next(error);
  }
};

export const addMcpServer = async (req, res, next) => {
  try {
    const { name, description, transport, endpointUrl, allowedTools } = req.body || {};
    const server = await createMcpServerConfig({
      ownerId: req.user._id,
      name,
      description,
      transport,
      endpointUrl,
      allowedTools
    });
    return res.status(201).json({
      message: 'MCP server configured',
      server
    });
  } catch (error) {
    return next(error);
  }
};

export const connectMcp = async (req, res, next) => {
  try {
    const server = await connectMcpServer({
      ownerId: req.user._id,
      serverId: req.params.id
    });
    return res.status(200).json({
      message: 'MCP server connected',
      server
    });
  } catch (error) {
    return next(error);
  }
};

export const disconnectMcp = async (req, res, next) => {
  try {
    const server = await disconnectMcpServer({
      ownerId: req.user._id,
      serverId: req.params.id
    });
    return res.status(200).json({
      message: 'MCP server disconnected',
      server
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMcpPermissions = async (req, res, next) => {
  try {
    const { allowedTools, trusted } = req.body || {};
    const server = await updateMcpServerPermissions({
      ownerId: req.user._id,
      serverId: req.params.id,
      allowedTools,
      trusted
    });
    return res.status(200).json({
      message: 'MCP server permissions updated',
      server
    });
  } catch (error) {
    return next(error);
  }
};

export const invokeMcpTool = async (req, res, next) => {
  try {
    const { toolName, arguments: toolArgs } = req.body || {};
    const result = await executeMcpTool({
      serverId: req.params.id,
      toolName,
      arguments: toolArgs,
      ownerId: req.user._id
    });
    return res.status(200).json({
      message: 'MCP tool executed',
      result
    });
  } catch (error) {
    return next(error);
  }
};

export const removeMcpServer = async (req, res, next) => {
  try {
    await deleteMcpServer({
      ownerId: req.user._id,
      serverId: req.params.id
    });
    return res.status(200).json({
      message: 'MCP server deleted'
    });
  } catch (error) {
    return next(error);
  }
};
