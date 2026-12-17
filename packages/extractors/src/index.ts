// Extractor contract (spec section 4.1). Concrete extractors arrive in M1 (cdk) and M2 (ts, nest, events).
import type { GraphEdge, GraphNode, Provenance, Unresolved } from '@milliarium/core';

export interface SourceFile {
  /** Repo-relative path, forward slashes. */
  path: string;
  content: string;
}

export interface ExtractContext {
  repoRoot: string;
  commit: string;
  files: readonly SourceFile[];
}

export interface ExtractResult {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  provenance: readonly Provenance[];
  unresolved: readonly Unresolved[];
}

/** Extractors are pure functions of (files, config) so they can run incrementally. */
export interface Extractor {
  name: string;
  appliesTo(file: SourceFile): boolean;
  extract(ctx: ExtractContext): Promise<ExtractResult>;
}
