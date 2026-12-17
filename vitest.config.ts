import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (pkg: string): string => fileURLToPath(new URL(`./packages/${pkg}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    // Tests run against workspace sources, so no build is needed first.
    alias: {
      '@milliarium/core': src('core'),
      '@milliarium/extractors': src('extractors'),
      '@milliarium/mcp-server': src('mcp-server'),
    },
  },
  test: {
    include: ['packages/*/src/**/*.test.ts'],
  },
});
