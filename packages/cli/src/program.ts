import { overview, renderOverview } from '@milliarium/core';
import { Command, InvalidArgumentError } from 'commander';

export interface CliIo {
  out(text: string): void;
  err(text: string): void;
  setExitCode(code: number): void;
  startMcpServer(): Promise<void>;
}

const TOOLS: Record<string, (budgetTokens: number | undefined) => string> = {
  overview: (budgetTokens) => renderOverview(overview(), budgetTokens),
};

function positiveInt(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new InvalidArgumentError('must be a positive integer');
  return n;
}

export function buildProgram(io: CliIo): Command {
  const program = new Command('milliarium').description('A system map for coding agents.');

  program
    .command('index')
    .argument('<repo>', 'path to the repository to index')
    .description('build the graph for a repository')
    .action(() => {
      io.err('index is not implemented yet (milestone M1)\n');
      io.setExitCode(1);
    });

  program
    .command('query')
    .argument('<tool>', `one of: ${Object.keys(TOOLS).join(', ')}`)
    .option('--budget-tokens <n>', 'upper bound on response size in tokens', positiveInt)
    .description('run an MCP tool from the command line')
    .action((tool: string, opts: { budgetTokens?: number }) => {
      const handler = TOOLS[tool];
      if (!handler) {
        io.err(`unknown tool: ${tool}\n`);
        io.setExitCode(1);
        return;
      }
      io.out(handler(opts.budgetTokens) + '\n');
    });

  program
    .command('mcp')
    .description('start the MCP server on stdio')
    .action(() => io.startMcpServer());

  return program;
}
