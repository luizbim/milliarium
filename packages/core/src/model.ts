// Graph data model (spec section 5). Everything here is derived knowledge (ADR-0001).

export const NODE_KINDS = [
  'repo',
  'service',
  'module',
  'handler',
  'route',
  'event_type',
  'event_bus',
  'rule',
  'queue',
  'topic',
  'table',
  'state_machine',
  'stack',
  'region',
  'iam_principal',
  'domain_concept',
  'decision',
] as const;

export type NodeKind = (typeof NODE_KINDS)[number];

export const EDGE_KINDS = [
  'contains',
  'publishes',
  'consumes',
  'routes_to',
  'matches',
  'handled_by',
  'deployed_in',
  'can_access',
  'depends_on',
  'governed_by',
  'supersedes',
] as const;

export type EdgeKind = (typeof EDGE_KINDS)[number];

export type Confidence = 'exact' | 'inferred' | 'partial';

/** Where a derived fact came from. Line numbers are 1-based and inclusive. */
export interface Provenance {
  id: string;
  extractor: string;
  file: string;
  lineStart: number;
  lineEnd: number;
  commit: string;
}

export interface GraphNode {
  /** Stable id, derived from kind + canonical key. */
  id: string;
  kind: NodeKind;
  attrs: Readonly<Record<string, unknown>>;
  provenanceId: string;
  confidence: Confidence;
}

export interface GraphEdge {
  id: string;
  kind: EdgeKind;
  from: string;
  to: string;
  attrs: Readonly<Record<string, unknown>>;
  provenanceId: string;
  confidence: Confidence;
}

/** A fact an extractor could not resolve statically. Recorded, never guessed. */
export interface Unresolved {
  extractor: string;
  file: string;
  lineStart: number;
  lineEnd: number;
  reason: string;
}
