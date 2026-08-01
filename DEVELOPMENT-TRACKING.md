# DEVELOPMENT-TRACKING.md (agent memory)

A concise memory log of the build, kept alongside `PROJECT-DEVELOPMENT-PHASE-TRACKING.md`.

## Environment facts
- Workspace root: `D:\972026\312-finance-consultant` (was **empty** at start — no pre-existing PROJECT-detail.md, tracking, or code).
- Shell: PowerShell; Node v20.19.0; TypeScript 5.x via npm.
- Stack chosen: TypeScript (ESM) + Zod only — for strict typing and type-safe config.

## Decisions
- **Architecture**: modular skill-registry pattern. One orchestrator (CoT router) + six advisors (budget-cashflow, debt-management, investing, retirement-tax, insurance-risk, goal-planning) instead of a fixed hierarchy. Advisors are uniform `AdvisorAgent`s so the registry treats them generically.
- **LLM**: provider-agnostic OpenAI-compatible transport with retry/backoff/ordered failover; injectable `LlmTransport` for tests.
- **Resilience**: deterministic fallback synthesizers at router and every advisor; metrics force-merged so the LLM never invents numbers. Guarantees a schema-valid consultation with zero LLM.
- **Context**: `ContextManager` budgets every LLM call (summarize-older / rolling-window / drop-oldest).
- **Tools**: 13 pure deterministic calculators, JSON-schema-validated input + output, cached.

## Build log (chronological)
1. Created dir layout: `src/{config,core,types,tools,hooks,agents,registry}`, `scripts`, `references`, `assets`, `config`.
2. Foundation: `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`, config Zod schema + env loader + defaults + JSON config + feature flags; domain types (finance, session, messages).
3. Core: `deep-merge`, `result`, `errors`, `tokens`, `logger`, `llm-client`, `context-manager`, `runtime`.
4. Tools: `types` (JSON-schema validator), `registry` (caching), `financial/formulas` (pure math), `financial/tools` (13 tools).
5. Hooks: `types`, `emitter`, `events`, `registry`, `builtin` (audit/metrics/state-sync/event), factory.
6. Agents: `types`, `profile-summary`, `advisor-runner`, `metrics`, `orchestrator`, 6 `advisors` + `base` fallback synthesizer.
7. Registry: `skill-registry` (self-validation), `consultation-engine`, `index` composition root.
8. Fixed typecheck issues: config re-exports, deep-merge array typing, toError import location, JSON-schema number/integer acceptance, Recommendation references default, orchestrator param usage, emitter generic constraint.
9. Verified: `tsc` strict build clean; `dist/` emits; `node scripts/validate-skill.js` passes all assertions offline; `node scripts/demo.js` produces a full consultation via fallback.
10. References, assets (diagrams + schemas + seed), scripts (setup/seed/clean), SKILL.md, README, LICENSE, PROJECT-detail, tracking docs.

## Known caveats
- Tax brackets in `tax-estimator` are simplified/illustrative (2024-like, rounded); not legal tax advice.
- Token estimation is heuristic (~4 chars/token); sufficient for budgeting without a tokenizer dependency.
- Default LLM endpoint is OpenAI; set env or inject a transport to use others.

## Final state
All 10 phases ☑ 100%. `npm run typecheck` clean, `npm run build` clean, `npm test` green.


## v1.1.0 upgrade pass (research grounding + production hardening)
- Created `RESEARCH-PAPER-KNOWLEDGE-BRAIN.md` with **29** curated, applied papers (life-cycle, portfolio theory, retirement withdrawal, behavioral finance, defaults, financial literacy, household finance, insurance/risk).
- Added machine-readable `src/research/citations.ts` (Citation registry + helpers `citationsForCategory`, `resolveCitations`, `formatCitation`).
- Added `citations` (CitationRef) to `AdvisorOutputSchema` and `FinanceConsultationSchema`; orchestrator aggregates and dedupes citations, attaches per-advisor.
- Wired `citation:<key>` references into fallback synthesizer recommendations and advisor domain prompts (GROUNDING lines).
- Engine-level `FinancialProfileSchema` validation -> `StateValidationError` on malformed profiles.
- Dependency-free test suite `tests/formulas.test.mjs` (21 assertions) wired into `npm test`.
- `scripts/diagnostics.js` pre-flight health check (reports config/agents/tools/hooks/citations).
- `CHANGELOG.md`, `CONTRIBUTING.md`; version bumped to 1.1.0.
- Fixed JSON-schema validator number/integer acceptance; fixed strict-mode schema recognition of citations (strip `appliesTo` via `toCitationRef`).
- Verified: typecheck 0, build 0, `npm test` green, diagnostics OK (6 advisors, 13 tools, 22 hooks, 29 citations).

## Known caveats (v1.1)
- Citations are recalled from training; documented integrity note recommends verifying against primary sources.
- `totalInterestPaid`/`periodsToPayoff` use ceil-period approximations (documented in tests).
- Tax brackets remain simplified/illustrative.

## v1.2.0 upgrade (RAG + tax + persistence)
- RAG: `src/rag/` (types, LocalMarkdownRagProvider with recursive indexing + BM25, NoopRagProvider, factory). Wired into advisor-runner; buildSkill indexes `references/domain` (37 snippets). `enableRagGrounding` gates it; `runtime.rag` exposed.
- Tax: `src/tax/` (types + TaxProviderRegistry + applyBands, providers us-federal/flat/uk). `tax-estimator` tool now uses `ctx.runtime.tax` with optional `jurisdiction`, falls back to embedded US logic standalone. Config `tax.defaultJurisdiction` + env `FC_TAX_JURISDICTION`; `runtime.tax` exposed.
- Persistence: `src/persistence/` (types, Memory, FileSystem, Sqlite via node:sqlite non-literal import + capability error). Engine saves + resumes by sessionId; Skill.loadSession/listSessions; `enablePersistence` opts into default memory store.
- Tests: `tests/features.test.mjs` (27 assertions) for RAG retrieval, tax switching, memory+fs stores, engine resume. Wired into `npm test`. Diagnostics reports rag/tax/persistence.
- Fixes along the way: strict schema citation fields; tax `node:sqlite` type resolution via non-literal specifier; JSON-config `tax` property; recursive RAG indexing (excluded prompts/ to keep advisor grounding clean).
- Verified: typecheck 0, build 0, formulas 21 + features 27 + validate all green; diagnostics OK (6 advisors, 13 tools, 22 hooks, 29 citations, 37 RAG snippets, 3 tax providers).