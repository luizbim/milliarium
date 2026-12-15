# CLAUDE.md

Read `PROJECT_SPEC.md` before starting any task. It is the source of truth for scope, architecture and milestones.

## How we work
- Work one milestone at a time (spec section 12). Do not start the next milestone until the current one's acceptance criteria pass.
- Small, reviewable steps. Propose a short plan before changes that touch more than one package.
- Tests first for extractors, linker and drift logic. Extractor output is covered by snapshot tests against `fixtures/auction-platform`.
- Never guess unresolvable facts in extractors. Record them as `unresolved` / `partial` with provenance.
- Every derived node and edge must carry provenance (extractor, file, line range, commit).
- Keep the derived vs declared boundary (ADR-0001): indexer code never writes to `docs/decisions/`.

## Decisions
- Architectural or scope decisions get an ADR in `docs/decisions/` using the format in spec section 6.
- When I choose between alternatives or reject a suggestion with a reason, offer to draft an ADR at the end of the task. Do not interrupt mid-task.
- If a change contradicts an accepted ADR, stop and flag it before proceeding.

## Conventions
- TypeScript strict mode, ESM, Node 22+, pnpm workspaces.
- No `any` in public interfaces. Schemas with zod at boundaries (config, ADR frontmatter, MCP inputs).
- MCP tool responses are compact text for agents, with `file:line` references, and respect `budget_tokens`.
- No code from former employers anywhere in this repo, including fixtures.
- Writing style in docs and comments: plain, no em dashes.

## Commands
- `pnpm build` / `pnpm test` / `pnpm lint` / `pnpm typecheck`
- `pnpm milliarium index <repo>`
- `pnpm milliarium query <tool> <args>`