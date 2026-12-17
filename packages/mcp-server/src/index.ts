import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.js';

export { createServer } from './server.js';

export async function runStdioServer(): Promise<void> {
  await createServer().connect(new StdioServerTransport());
}
