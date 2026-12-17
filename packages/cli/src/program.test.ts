import { describe, expect, it } from 'vitest';
import { buildProgram } from './program.js';

async function run(...args: string[]): Promise<{ out: string; err: string; exitCode: number }> {
  let out = '';
  let err = '';
  let exitCode = 0;
  const program = buildProgram({
    out: (s) => (out += s),
    err: (s) => (err += s),
    setExitCode: (code) => (exitCode = code),
    startMcpServer: () => Promise.resolve(),
  });
  program.exitOverride();
  program.configureOutput({ writeOut: (s) => (out += s), writeErr: (s) => (err += s) });
  await program.parseAsync(['node', 'milliarium', ...args]);
  return { out, err, exitCode };
}

describe('cli', () => {
  it('query overview prints the stub overview', async () => {
    const { out, exitCode } = await run('query', 'overview');
    expect(out).toContain('milliarium overview: no index yet');
    expect(exitCode).toBe(0);
  });

  it('query overview passes --budget-tokens through', async () => {
    const { out } = await run('query', 'overview', '--budget-tokens', '10');
    expect(out).toContain('more lines omitted');
  });

  it('query with an unknown tool fails', async () => {
    const { err, exitCode } = await run('query', 'nope');
    expect(err).toContain('unknown tool: nope');
    expect(exitCode).toBe(1);
  });

  it('index is not implemented yet and says so', async () => {
    const { err, exitCode } = await run('index', '.');
    expect(err).toContain('not implemented yet');
    expect(exitCode).toBe(1);
  });
});
