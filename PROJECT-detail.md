# PROJECT-detail.md — Finance Consultant Skill

## 1. Overview

The **Finance Consultant Skill** is an open-source, production-grade personal
finance consultation skill. It transforms a client financial profile plus a
natural-language query into a structured, prioritized, schema-validated
consultation across six financial specialties, while guaranteeing a valid
result even when the LLM provider is unavailable.

## 2. Goals & non-goals

### Goals
- Deliver **comprehensive** personal finance advice spanning budgeting, debt,
  investing, retirement/tax, insurance, and goal planning.
- Provide a **flexible, modular** agent architecture (skill-registry + CoT router
  + specialized sub-advisors) that is easy to extend.
- Guarantee **correctness**: deterministic, schema-validated financial math;
  validated I/O on every tool; Zod-validated config and domain objects.
- Guarantee **resilience**: graceful, deterministic fallbacks at every layer so
  the skill never hard-fails on LLM unavailability.
- Achieve **open-source / production quality**: type-safe, documented, tested,
  structured logging, context management, no placeholders.

### Non-goals (explicitly out of scope for this build)
- Real model training / pulling.
- Git CI flows.
- Live brokerage/bank data ingestion (the tools are calculators, not data APIs).
- Acting as licensed financial advice (disclaimers are mandatory).

## 3. Architecture

See `SKILL.md` (registry & contract) and `assets/system-architecture.md` (diagram).

- **Composition root** (`src/registry/index.ts`): `buildSkill()` wires runtime,
  tools, hooks, agents, and the consultation engine, then runs a registry self-check.
- **Consultation engine** (`src/registry/consultation-engine.ts`): orchestrates the
  router → advisors → aggregation pipeline with full hook lifecycle emission and
  optional bounded parallelism.
- **Orchestrator router** (`src/agents/orchestrator/orchestrator.ts`): explicit
  focus areas → CoT LLM routing (constrained to 6 categories) → keyword heuristic.
- **Sub-advisors** (`src/agents/advisors/advisors.ts`): six domain agents, each with
  an embedded system prompt and a deterministic fallback synthesizer.
- **Shared advisor runner** (`src/agents/advisor-runner.ts`): metrics → context
  budget → LLM JSON call → parse → validate → fallback → schema-validate.
- **Tools** (`src/tools/financial/`): 13 deterministic, JSON-schema-validated,
  cacheable financial calculators backed by pure math in `formulas.ts`.
- **Hooks** (`src/hooks/`): lifecycle registry + typed emitter + built-in audit,
  metrics, state-sync, and event-emission hooks.
- **Core** (`src/core/`): runtime, logger, LLM client (provider-agnostic + failover),
  context manager, error hierarchy, Result type, token estimation.
- **Config** (`src/config/`): Zod schema, env overrides, defaults, feature flags.

## 4. Domain model

Canonical types live in `src/types/`:
- `FinancialProfile` — the client's complete financial picture (income, expenses,
  assets, liabilities, goals, insurance, risk tolerance).
- `ConsultationRequest` / `FinanceConsultation` — the request/response contract.
- `AdvisorOutput` / `Recommendation` — per-advisor structured results.
All domain objects are Zod-validated and mirrored as JSON Schema in `assets/schemas/`.

## 5. Reliability model (graceful degradation)

| Layer | Failure mode | Fallback |
| --- | --- | --- |
| Router | CoT LLM call fails/returns bad categories | deterministic keyword heuristic |
| Advisor | LLM call fails or output unparseable | deterministic fallback synthesizer (rule-based, from validated tool metrics) |
| Advisor | runtime crash | last-resort minimal valid `AdvisorOutput` (flagged) |
| Tool | bad input/output | `ToolValidationError`/`ToolExecutionError` returned (never thrown to caller) |
| LLM endpoint | 4xx non-429 | no retry; try failover endpoint |
| LLM endpoint | 429 / 5xx / network | retry with backoff, then failover |

Every advisor output is force-merged with validated tool metrics so **numbers are
never hallucinated by the LLM**. The final `FinanceConsultation` is validated
against `FinanceConsultationSchema`.

## 6. Quality gates

- `npm run typecheck` — strict TypeScript, no unused symbols, strict null checks.
- `npm test` / `npm run validate` — offline suite: registry consistency, tool math
  spot-checks, LLM success path (mock transport), fallback path, schema compliance.
- `npm run build` — emits `dist/` with declarations.

## 7. Extension model

- Add a tool → `ToolDefinition` + `registry.register`.
- Add an advisor → implement `AdvisorAgent`, register; the self-check enforces
  category/id consistency.
- Add a hook → `HookRegistry.register(stage, id, handler, priority)`.
- Custom LLM → `LlmTransport` via `buildSkill({ llmTransport })`.
- Persist state → `buildSkill({ stateSink })`.
- External events → subscribe to `skill.events`.

## 8. File inventory

Source: `src/{config,core,types,tools,hooks,agents,registry}/**/*.ts`
Config: `config/{config.schema,default.config,feature-flags}.json`
References: `references/{domain,prompts}/*.md`
Assets: `assets/{system-architecture.md,schemas/*.json,seed/profiles.json}`
Scripts: `scripts/{setup,seed,demo,validate,clean}.js`
Docs: `SKILL.md`, `README.md`, `PROJECT-detail.md`, `PROJECT-DEVELOPMENT-PHASE-TRACKING.md`
