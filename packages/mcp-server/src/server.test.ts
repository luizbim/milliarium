import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from './server.js';

async function connect(): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createServer().connect(serverTransport);
  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientTransport);
  return client;
}

describe('mcp server', () => {
  let client: Client | undefined;
  afterEach(async () => {
    await client?.close();
  });

  it('lists the overview tool', async () => {
    client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(['overview']);
  });

  it('answers overview with the stub text', async () => {
    client = await connect();
    const result = await client.callTool({ name: 'overview', arguments: {} });
    expect(result.content).toMatchObject([{ type: 'text' }]);
    expect(JSON.stringify(result.content)).toContain('milliarium overview: no index yet');
  });

  it('rejects an invalid budget_tokens', async () => {
    client = await connect();
    const result = await client.callTool({ name: 'overview', arguments: { budget_tokens: -1 } });
    expect(result.isError).toBe(true);
  });
});
