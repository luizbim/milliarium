#!/usr/bin/env node
import { runStdioServer } from '@milliarium/mcp-server';
import { buildProgram } from './program.js';

const program = buildProgram({
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
  setExitCode: (code) => (process.exitCode = code),
  startMcpServer: runStdioServer,
});

await program.parseAsync(process.argv);
