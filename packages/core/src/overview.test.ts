import { describe, expect, it } from 'vitest';
import { overview, renderOverview } from './overview.js';

describe('overview (stub)', () => {
  it('reports an empty, unindexed graph', () => {
    expect(overview()).toEqual({
      indexed: false,
      services: [],
      stacks: [],
      regions: [],
      eventBuses: [],
      counts: { nodes: 0, edges: 0 },
    });
  });

  it('renders compact text that tells the agent what to do next', () => {
    expect(renderOverview(overview())).toMatchInlineSnapshot(`
      "milliarium overview: no index yet
      services: 0 | stacks: 0 | regions: 0 | event buses: 0
      nodes: 0 | edges: 0
      next: run \`milliarium index <repo>\`"
    `);
  });

  it('respects budget_tokens', () => {
    const text = renderOverview(overview(), 10);
    expect(text.split('\n')[0]).toBe('milliarium overview: no index yet');
    expect(text).toContain('more lines omitted');
  });
});
