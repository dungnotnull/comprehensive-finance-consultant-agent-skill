# Changelog

All notable changes to the Finance Consultant Skill are documented here.
This project adheres to [Semantic Versioning](https://semver.org/).

## [1.2.0] — 2026-08-01
### Added
- **RAG grounding layer** (`src/rag/`): offline, dependency-free BM25-style retriever
  over `references/domain/*.md`. When `enableRagGrounding` is on, advisors inject the
  top-k retrieved domain snippets into their system prompt. Pluggable `RagProvider`
  interface (`LocalMarkdownRagProvider`, `NoopRagProvider`); inject via `buildSkill({ rag })`.
- **Pluggable tax-jurisdiction providers** (`src/tax/`): `TaxProvider` interface +
  `TaxProviderRegistry` with `us-federal` (default), `flat-10`, and `uk-income`
  (illustrative). The `tax-estimator` tool now accepts an optional `jurisdiction` and
  delegates to the registry; custom providers register without code changes.
  Config: `tax.defaultJurisdiction` (env `FC_TAX_JURISDICTION`).
- **Session persistence** (`src/persistence/`): `SessionStore` interface with
  `MemorySessionStore`, `FileSystemSessionStore` (zero-dep JSON files), and
  `SqliteSessionStore` (real CRUD via Node 22+ `node:sqlite` with a clear capability
  error on older runtimes). The engine saves state and resumes sessions by
  `sessionId`; `Skill.loadSession` / `Skill.listSessions` exposed.
- Diagnostics now report RAG, tax, and persistence health.
- `tests/features.test.mjs` covering RAG retrieval, tax switching, and session resume.

### Changed
- `buildSkill` wires RAG + tax + store; `npm test` runs formulas + features + validation.
- RAG indexes `references/domain` (domain knowledge only) to keep advisor grounding clean.

## [1.1.0] — 2026-08-01## [1.1.0] — 2026-08-01
### Added
- **Research grounding**: `RESEARCH-PAPER-KNOWLEDGE-BRAIN.md` with 29 curated, applied scientific papers and a machine-readable citation registry (`src/research/citations.ts`).
- Recommendations now carry `citation:<key>` references; consultations include a deduplicated `citations` block (authors, year, title, venue, finding) at the top level and per advisor output.
- Advisor system prompts now list grounded citation keys per specialty so the LLM can cite evidence.
- Engine-level `FinancialProfile` schema validation with clear `StateValidationError` on malformed input.
- Dependency-free unit-test suite for the financial math library (`tests/formulas.test.mjs`).
- Diagnostics / pre-flight health-check script (`scripts/diagnostics.js`).
- Disclaimers now reference research grounding and citation verification.
- `CONTRIBUTING.md`.

### Changed
- Fallback synthesizer recommendations reference real research (e.g. 4% rule -> Bengen 1994; emergency fund -> Carroll 1997) instead of generic guideline files.
- `npm test` now runs the formula unit tests and the integration validation suite.

## [1.0.0] — 2026-08-01
### Added
- Initial release: modular skill-registry architecture with chain-of-thought router and six specialized sub-advisors.
- 13 deterministic, JSON-schema-validated financial calculator tools.
- Provider-agnostic LLM client (retry, backoff, endpoint failover) with injectable transport.
- Context-window manager, structured logger, typed error hierarchy, `Result<T>`.
- Hook lifecycle with audit/metrics/state-sync/event built-ins.
- Graceful deterministic fallbacks at every layer; schema-valid consultation guaranteed with zero LLM.
- Zod-validated configuration with env overrides and feature flags.
- `SKILL.md`, `README.md`, `PROJECT-detail.md`, `PROJECT-DEVELOPMENT-PHASE-TRACKING.md`.
- Scripts: setup, seed, demo, validate, clean.
