import { overview, renderOverview } from '@milliarium/core';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const budgetTokens = z.number().int().positive().optional().describe('Upper bound on response size in tokens.');

export function createServer(): McpServer {
  const server = new McpServer({ name: 'milliarium', version: '0.0.0' });

  server.registerTool(
    'overview',
    {
      description:
        'Services, stacks, regions, event buses, counts and top-level flows. Call this first in a new session.',
      inputSchema: { budget_tokens: budgetTokens },
    },
    ({ budget_tokens }) => ({
      content: [{ type: 'text', text: renderOverview(overview(), budget_tokens) }],
    }),
  );

  return server;
}
