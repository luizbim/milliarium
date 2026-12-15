# Milliarium: Project Specification

> A system map for coding agents. Milliarium turns an event-driven TypeScript + AWS CDK codebase into a queryable graph of services, events, infrastructure, domain concepts and architectural decisions, and serves it to agents (Claude Code, Codex, Cursor) over MCP. Goal: agents understand *how the system works and why*, using a fraction of the tokens they spend today on grep and file reads.

Status: pre-alpha. This document is the source of truth for scope. Changes to scope go through an ADR in `docs/decisions/`.

---

## 1. Problem

Coding agents explore codebases by repeated grep, glob and file reads. This is expensive (input tokens dominate agent cost) and shallow:

- **Cross-service flows are invisible.** In event-driven systems the link between a publisher and a consumer goes through infrastructure (EventBridge rules, SQS, SNS), not through function calls. Grep and call-graph tools cannot answer "what happens when a bid is accepted?"
- **Infrastructure is disconnected from code.** Which Lambda handles which queue, in which region, with which IAM permissions, lives in CDK, not in the handler.
- **The "why" is lost.** Code shows what was built, not why, which alternatives were rejected, or which constraints must hold. Agents happily "fix" deliberate decisions.
- **Docs rot.** Hand-written architecture docs drift from code within weeks.

Existing tools (Codebase-Memory, CodeGraph, cgraphy, Code Atlas, DeepWiki and similar) map **code structure**: symbols, calls, imports. Milliarium maps **system structure and decisions**, which is the gap.

## 2. Core principle: derived vs declared knowledge

Everything Milliarium knows falls into exactly one of two categories. This is the most important design rule (see ADR-0001).

| | Derived knowledge | Declared knowledge |
|---|---|---|
| What | Structure, event topology, infra, flows, summaries | Decisions, rationale, constraints, rejected alternatives |
| Source | Extracted from code and CDK by Milliarium | Written (or approved) by a human |
| Storage | `.milliarium/graph.db` (regenerable, gitignored) | `docs/decisions/*.md` (versioned, reviewed in PRs) |
| Edited by hand? | Never | Always human-owned |
| When stale | Re-run the indexer | Flagged by drift detection, resolved by a human |

Rules that follow:
- The indexer never writes to declared files. Phase 2 tooling may *draft* declared content, but a human approves it before it lands.
- Every derived fact carries provenance: extractor, file, line range, commit SHA.
- LLM-generated content (summaries) is derived, marked `generated: true`, and cached by content hash.

## 3. Scope

### In scope (v1)
- TypeScript codebases (Node), including NestJS applications.
- AWS CDK (TypeScript) infrastructure.
- AWS event plumbing: EventBridge (buses, rules, event patterns, `PutEvents`), SQS, SNS, Lambda, API Gateway, DynamoDB tables, Step Functions (basic).
- Multi-stack and multi-region CDK apps.
- ADRs in Markdown with YAML frontmatter.
- MCP server (stdio) + CLI.

### Out of scope (v1)
- Other languages or IaC tools (Terraform, Pulumi, Serverless Framework). The extractor interface must allow adding them later.
- Kafka, RabbitMQ, non-AWS clouds.
- A web UI. (A static HTML graph export is a nice-to-have, phase 4.)
- Hosted/SaaS mode. Everything runs locally.
- Vector RAG as the primary retrieval mechanism. Structure first; embeddings are an optional auxiliary search later.

## 4. Architecture

```
            ┌──────────────────────── Layer 1: derived (deterministic) ────────────────────────┐
 repo ──►   │ Extractors ──► Linker ──► Graph store (SQLite) ──► Summarizer (LLM, cached)      │
            │  ts / nest / cdk / events      resolves edges                                    │
            └───────────────────────────────────────────────────────────────────────────────────┘
                                                │
 docs/decisions/*.md ──► ADR parser ──► anchors resolved to graph nodes
                                                │
                                    ┌───────────┴───────────┐
                                    ▼                       ▼
                             MCP server (stdio)        CLI (index, query, check-drift)
                                    │                       │
                                    ▼                       ▼
                         Claude Code / Codex / Cursor     CI (drift check on PRs)

            ┌──────────────────── Layer 2: declared capture (phase 2) ─────────────────────┐
            │ Agent skill (thin) ──► MCP tools: note_decision_candidate, draft_decision      │
            └───────────────────────────────────────────────────────────────────────────────┘
```

### 4.1 Extractors
Each extractor implements a common interface and emits nodes and edges with provenance. Extractors are pure functions of (files, config) so they can run incrementally.

```ts
interface Extractor {
  name: string;
  appliesTo(file: SourceFile): boolean;
  extract(ctx: ExtractContext): Promise<ExtractResult>; // { nodes, edges, unresolved }
}
```

1. **TypeScript extractor** (ts-morph): modules, exported classes/functions, imports, call sites relevant to other extractors. Deliberately *not* a full call graph; other tools do that well.
2. **NestJS extractor**: modules, controllers + routes, providers, `@OnEvent`, `@EventPattern`, `@MessagePattern`, injected clients.
3. **CDK extractor**: runs `cdk synth` (or reads an existing `cdk.out`) and parses the CloudFormation templates + `manifest.json`. Parsing synthesized output is deterministic and avoids interpreting arbitrary construct code. Captures stacks, regions, accounts, resources, EventBridge rules + event patterns + targets, SQS/SNS subscriptions, Lambda handlers (via asset metadata), IAM policy statements between resources. Maps CloudFormation logical IDs back to construct paths via `aws:cdk:path` metadata.
4. **Event publisher extractor**: finds `PutEventsCommand` / `putEvents` / `SendMessage` / `Publish` calls and resolves `Source`, `DetailType`, queue/topic references where statically resolvable. Unresolvable values are recorded as `unresolved` with location, never guessed.

### 4.2 Linker
Resolves cross-extractor edges, the core value of the project:
- Publisher call (code) → event type → EventBridge rule (pattern match on `source` / `detail-type`) → target (Lambda/SQS) → handler code.
- Lambda resource (CDK) → handler file/function (code).
- Resource → resource permissions (IAM).
Event pattern matching must implement EventBridge semantics for the common operators (exact, prefix, anything-but, exists). Unsupported operators are recorded as partial matches.

### 4.3 Graph store
SQLite, single file at `.milliarium/graph.db`, gitignored. Tables: `nodes`, `edges`, `provenance`, `file_hashes`, `summaries`, `decisions`, `decision_anchors`, `index_runs`. Full-text search via FTS5. Schema migrations versioned.

### 4.4 Summarizer (LLM)
Generates short summaries for services, event types, and flows. Requirements:
- Optional. `--no-llm` produces a fully functional graph without summaries.
- Cached by hash of the inputs (node content + neighbor signatures). Re-run only on change.
- Bounded cost: configurable token budget per run; report tokens spent.
- Uses the Anthropic API by default, provider behind an interface.

### 4.5 Incremental indexing
- Track content hashes per file and the last indexed commit.
- On `milliarium index`, compute changed files via `git diff` + hash comparison; re-run only applicable extractors on changed files; re-link affected subgraph; invalidate affected summaries.
- CDK changes trigger a re-synth (or re-read of `cdk.out`) for affected stacks.
- Target: incremental re-index of a single-file change in under 5 seconds on the fixture repo (excluding `cdk synth`).

### 4.6 Decisions (ADRs)
Format defined in section 6. The parser loads all ADRs, validates frontmatter, resolves `applies_to` anchors to graph nodes, and records unresolved anchors as warnings (an unresolved anchor is itself a drift signal).

### 4.7 Drift detection
`milliarium check-drift --base <ref>` analyses a diff and reports:
- Accepted ADRs whose anchored nodes changed materially (threshold configurable; calibrated via the benchmark).
- ADR anchors that no longer resolve.
- New event types, rules, or cross-service edges with no governing ADR (informational).
Outputs human text and JSON; exits non-zero only when configured to. Ships with a GitHub Action example.

## 5. Data model

**Node kinds:** `repo`, `service` (deployable unit), `module`, `handler`, `route`, `event_type` (source + detail-type), `event_bus`, `rule`, `queue`, `topic`, `table`, `state_machine`, `stack`, `region`, `iam_principal`, `domain_concept` (phase 3), `decision`.

**Edge kinds:** `contains`, `publishes`, `consumes`, `routes_to` (rule → target), `matches` (rule → event_type), `handled_by` (resource → handler), `deployed_in` (resource → stack/region), `can_access` (IAM, with actions), `depends_on`, `governed_by` (node → decision), `supersedes` (decision → decision).

Every node and edge: `id` (stable, derived from kind + canonical key), `kind`, `attrs` (JSON), `provenance_id`, `confidence` (`exact` | `inferred` | `partial`).

## 6. ADR format

Path: `docs/decisions/NNNN-kebab-title.md`. Markdown body is free-form but should follow Context / Decision / Alternatives / Consequences.

```markdown
---
id: ADR-0012
title: Accepted bids are processed asynchronously via EventBridge
status: accepted          # proposed | accepted | superseded | deprecated
date: 2026-12-15
deciders: [luiz]
supersedes: ADR-0004      # optional
applies_to:               # anchors, resolved against the graph
  - path: services/bidding/**
  - node: event:auction.bids/BidAccepted
  - node: bus:auction-events
tags: [async, events]
---
```

Anchor types: `path` (glob), `node` (graph node id), `service`, `event`. Schema validated with zod; invalid ADRs fail `milliarium index` with a clear message.

## 7. MCP server

Transport: stdio. Every tool accepts an optional `budget_tokens` and returns compact, structured text designed for agents (not raw JSON dumps). Every response includes provenance references (`file:line`) so the agent can open source only when needed.

### Phase 1 tools
| Tool | Purpose |
|---|---|
| `overview` | Services, stacks, regions, event buses, counts, top-level flows. The "first call" for a new session. |
| `search` | FTS over node names, attrs, summaries, ADR titles. |
| `context` | Neighborhood of a node within a token budget: what it is, what it talks to, governing decisions. |
| `trace_event` | Full flow for an event type: publishers → bus → rules → targets → handlers → events they emit (configurable depth). |
| `infra` | A resource's stack, region, config, IAM relationships, and code it maps to. |
| `impact` | Given paths or node ids, what is downstream (consumers, dependent services, governed ADRs). |
| `decisions` | ADRs governing a node or path, with status and supersession chain. |

### Phase 2 tools
| Tool | Purpose |
|---|---|
| `check_drift` | Same as CLI, callable by the agent before finishing a task. |
| `note_decision_candidate` | Records a candidate decision during a session (summary, alternatives, affected nodes). Stored in `.milliarium/candidates.json`, not in `docs/`. |
| `draft_decision` | Produces an ADR draft from candidates with anchors resolved and `supersedes` suggested. Returns text; writing the file is the agent's normal edit, approved by the developer. |

## 8. Agent integration

- `milliarium init` writes the MCP config for detected agents and appends a short steering block to `CLAUDE.md` / `AGENTS.md` ("call `overview` first; prefer `trace_event` / `context` over grep for cross-service questions").
- **Phase 2 skill:** a thin skill that tells the agent *when* to call `note_decision_candidate` (developer chooses between alternatives, rejects an agent suggestion with a reason, introduces a constraint, contradicts an existing ADR) and to batch the review at the end of the session or before commit. All logic lives in MCP tools so other agents only need an `AGENTS.md`.
- The skill is probabilistic; the CI drift check is the deterministic backstop.

## 9. Evaluation harness (first-class, not an afterthought)

The project's claims must be measured.

- **Fixture repo:** `fixtures/auction-platform`, a small but realistic event-driven system written for this project: NestJS services (auctions, bidding, payments, notifications), CDK with 2 regions, EventBridge bus, SQS, DynamoDB, a few deliberate cross-service flows and 3 to 5 ADRs. Must not contain code from any employer.
- **Public repo:** at least one open-source TypeScript + CDK event-driven project, chosen in milestone M4.
- **Question set:** 10 to 20 questions per repo with golden answers, e.g. "What happens after BidAccepted is published?", "Which services can write to the payments table?", "Why is bid processing asynchronous?", "If I change the BidPlaced schema, what breaks?"
- **Arms:** agent headless without Milliarium vs with Milliarium. N runs per question per arm.
- **Metrics:** input/output tokens, tool calls, file reads, wall time, answer correctness (rubric-graded against golden answers, LLM-as-judge with spot checks by hand).
- **Output:** a markdown report in `eval/reports/` with medians and per-question breakdown. Results go in the README.

## 10. Tech stack

- TypeScript, Node 22+, pnpm workspaces.
- `ts-morph` (TS analysis), `better-sqlite3` (store + FTS5), `@modelcontextprotocol/sdk` (MCP), `zod` (schemas), `commander` (CLI), `gray-matter` (frontmatter), `minimatch`/`picomatch` (globs), `simple-git` or `git` via child process.
- `@anthropic-ai/sdk` for summaries and eval judging, behind a provider interface.
- `vitest` for tests. Snapshot tests for extractor output on fixtures.
- Optional later: `sqlite-vec` for auxiliary semantic search.

## 11. Repository layout

```
.
├── CLAUDE.md
├── PROJECT_SPEC.md
├── docs/decisions/            # ADRs for Milliarium itself (dogfooding)
├── packages/
│   ├── core/                  # graph model, store, linker, ADR parser, drift
│   ├── extractors/            # ts, nest, cdk, events
│   ├── summarizer/
│   ├── mcp-server/
│   └── cli/
├── fixtures/auction-platform/ # eval + test fixture
└── eval/                      # questions, runner, reports
```

## 12. Milestones and acceptance criteria

**M0: Skeleton.** Monorepo, CI (lint, typecheck, test), ADR-0001 committed, empty CLI and MCP server responding to `overview` with a stub.

**M1: Fixture + CDK extractor.** Fixture repo synthesizes; CDK extractor emits stacks, regions, resources, rules, targets, IAM edges with provenance. Snapshot tests pass.

**M2: Code extractors + linker.** TS, NestJS and event publisher extractors. Linker connects publisher → rule → handler. `milliarium query trace-event BidAccepted` returns the correct full flow on the fixture.

**M3: MCP phase 1.** All phase 1 tools, token budgets respected, `milliarium init` wires Claude Code. Manual test: Claude Code answers the fixture question set using Milliarium tools.

**M4: Eval harness.** Runner, golden answers, report. First published numbers on fixture + one public repo.

**M5: Incremental indexing + summaries.** Hash-based incremental runs meet the latency target; cached LLM summaries with cost report.

**M6: Decisions.** ADR parser, anchors, `decisions` tool, `governed_by` edges, `check-drift` CLI + GitHub Action.

**M7: Decision capture (phase 2).** Candidate + draft tools, skill, eval of capture quality on scripted sessions.

## 13. Open questions

- Threshold for "material change" in drift detection (calibrate in M6 via eval).
- How to represent dynamic event names (template strings, config-driven). v1: record as `partial` with the pattern.
- Whether to support reading `cdk.out` only (no synth) as the default for speed and safety.
- Domain concept extraction (phase 3): from entity types, DynamoDB key design, state machines, or LLM-assisted clustering?
- Final name (check npm and GitHub availability).