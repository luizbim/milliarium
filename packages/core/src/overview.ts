import { fitToBudget } from './budget.js';

export interface Overview {
  indexed: boolean;
  services: readonly string[];
  stacks: readonly string[];
  regions: readonly string[];
  eventBuses: readonly string[];
  counts: { nodes: number; edges: number };
}

/** Stub until the graph store exists (M1+). */
export function overview(): Overview {
  return {
    indexed: false,
    services: [],
    stacks: [],
    regions: [],
    eventBuses: [],
    counts: { nodes: 0, edges: 0 },
  };
}

export function renderOverview(o: Overview, budgetTokens?: number): string {
  const lines = [
    o.indexed ? 'milliarium overview' : 'milliarium overview: no index yet',
    [
      `services: ${String(o.services.length)}`,
      `stacks: ${String(o.stacks.length)}`,
      `regions: ${String(o.regions.length)}`,
      `event buses: ${String(o.eventBuses.length)}`,
    ].join(' | '),
    `nodes: ${String(o.counts.nodes)} | edges: ${String(o.counts.edges)}`,
  ];
  if (!o.indexed) lines.push('next: run `milliarium index <repo>`');
  return fitToBudget(lines, budgetTokens);
}
