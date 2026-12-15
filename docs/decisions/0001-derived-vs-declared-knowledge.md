---
id: ADR-0001
title: Separate derived knowledge from declared knowledge
status: accepted
date: 2026-12-15
deciders: [luiz]
applies_to:
  - path: packages/core/**
  - path: packages/extractors/**
  - path: packages/summarizer/**
  - path: docs/decisions/**
tags: [architecture, foundations]
---

# Separate derived knowledge from declared knowledge

## Context
Milliarium keeps documentation aligned with code and with the decisions behind it. Architecture docs usually rot for one of two reasons: generated content overwrites hand-written content, or hand-written content goes stale while code moves. Some knowledge can be extracted from the code (structure, event topology, infrastructure). Other knowledge exists only in people's heads (why something was built this way, which alternatives were rejected, which constraints must hold).

## Decision
All knowledge in Milliarium is classified as exactly one of:

- **Derived:** extracted from code and CDK by Milliarium. Stored in `.milliarium/graph.db`, gitignored, always regenerable, never edited by hand. Every fact carries provenance (extractor, file, line range, commit). LLM summaries are derived, marked as generated, and cached by content hash.
- **Declared:** decisions and rationale. Stored as Markdown ADRs in `docs/decisions/`, versioned, reviewed in PRs, human-owned. Tooling may draft declared content, but a human approves it before it is committed.

ADRs link to derived knowledge through `applies_to` anchors. Drift detection connects the two: when anchored derived knowledge changes, the tool asks a human whether the decision still holds. It never rewrites the decision itself.

## Alternatives considered
- **Single generated knowledge base (wiki style, e.g. DeepWiki).** Easy to start, but captures no rationale and cannot distinguish fact from intent.
- **Decisions stored in the graph DB only.** Better querying, but not reviewed in PRs, not portable, lost if the DB is deleted.
- **Fully hand-written architecture docs.** Highest quality on day one, guaranteed drift afterwards.

## Consequences
- The indexer can be rerun or deleted at any time with no data loss.
- Declared knowledge has a cost (human effort). Phase 2 reduces it through candidate capture and drafting, but never removes the human approval step.
- Drift detection becomes a core feature, not an add-on.
- Two storage mechanisms to maintain, linked by anchors that can break. Unresolved anchors are reported as drift signals.
