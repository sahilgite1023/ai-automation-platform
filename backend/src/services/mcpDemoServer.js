import crypto from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const DEMO_KNOWLEDGE_BASE = {
  platform: {
    name: 'NexusFlow AI Automation',
    engine: 'DAG Topological Execution Engine',
    capabilities: ['Autonomous Agents', 'Human-in-the-Loop', 'MCP', 'BullMQ']
  },
  status: {
    healthy: true,
    version: '1.0.0',
    environment: 'local-demo'
  }
};

/**
 * Creates a working local demonstration MCP server using the official @modelcontextprotocol/sdk.
 * Contains only harmless, deterministic sample tools.
 */
export const createDemoMcpServer = () => {
  const server = new McpServer({
    name: 'local-demo-mcp',
    version: '1.0.0'
  });

  server.registerTool(
    'echo_message',
    {
      description: 'Echoes a message back with a timestamp for MCP connectivity verification',
      inputSchema: {
        message: z.string().min(1).max(1000).describe('Message to echo back')
      }
    },
    async ({ message }) => ({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            echoed: message,
            timestamp: new Date().toISOString()
          })
        }
      ]
    })
  );

  server.registerTool(
    'analyze_text_stats',
    {
      description: 'Counts characters, words, sentences, and lines in a text string',
      inputSchema: {
        text: z.string().min(1).max(20000).describe('Input text to analyze')
      }
    },
    async ({ text }) => {
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      const lines = text.split(/\r?\n/).length;
      const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              characters: text.length,
              words,
              lines,
              sentences
            })
          }
        ]
      };
    }
  );

  server.registerTool(
    'hash_sha256',
    {
      description: 'Computes a SHA-256 hex digest of the provided input string',
      inputSchema: {
        input: z.string().min(1).max(10000).describe('String to hash')
      }
    },
    async ({ input }) => ({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            algorithm: 'sha256',
            digest: crypto.createHash('sha256').update(input).digest('hex')
          })
        }
      ]
    })
  );

  server.registerTool(
    'lookup_demo_kb',
    {
      description: 'Looks up harmless sample metadata keys (platform, status)',
      inputSchema: {
        key: z.enum(['platform', 'status']).describe('Knowledge base key')
      }
    },
    async ({ key }) => ({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            key,
            value: DEMO_KNOWLEDGE_BASE[key]
          })
        }
      ]
    })
  );

  return server;
};
