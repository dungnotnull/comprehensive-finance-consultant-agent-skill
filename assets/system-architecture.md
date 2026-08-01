# System Architecture

## Mermaid diagram

```mermaid
flowchart TD
    REQ[ConsultationRequest<br/>query + profile + optional focusAreas]
    ENG[ConsultationEngine<br/>src/registry/consultation-engine.ts]
    HOOKS[(HookRegistry<br/>src/hooks)]
    ORCH[Orchestrator / Router<br/>chain-of-thought + keyword fallback]
    ADV1[Budget & Cashflow Advisor]
    ADV2[Debt Management Advisor]
    ADV3[Investing Advisor]
    ADV4[Retirement & Tax Advisor]
    ADV5[Insurance & Risk Advisor]
    ADV6[Goal Planning Advisor]
    TOOLS[(Tool Registry<br/>13 financial calculators)]
    LLM[(LLM Client<br/>provider-agnostic + failover)]
    AGG[Aggregation<br/>prioritize + headline + disclaimers]
    OUT[FinanceConsultation<br/>schema-validated]

    REQ --> ENG
    ENG -->|consultation.before| HOOKS
    ENG --> ORCH
    ORCH -->|router.before/router.after| HOOKS
    ORCH -->|selects categories| SEL{selected advisors}
    SEL --> ADV1
    SEL --> ADV2
    SEL --> ADV3
    SEL --> ADV4
    SEL --> ADV5
    SEL --> ADV6
    ADV1 & ADV2 & ADV3 & ADV4 & ADV5 & ADV6 -->|compute baseline| TOOLS
    ADV1 & ADV2 & ADV3 & ADV4 & ADV5 & ADV6 -->|JSON mode| LLM
    ADV1 & ADV2 & ADV3 & ADV4 & ADV5 & ADV6 -->|on LLM failure| FB[deterministic fallback synthesizer]
    ADV1 & ADV2 & ADV3 & ADV4 & ADV5 & ADV6 -->|advisor.before/after| HOOKS
    ENG --> AGG
    AGG --> OUT
    OUT -->|consultation.after| HOOKS
```

## ASCII overview

```
                         ConsultationRequest
                                |
                        ConsultationEngine
                       /         |          \
            hooks.lifecycle   Orchestrator    session state
                              (router)
                                 |
                 +----- chain-of-thought LLM routing -----+
                 |   (fallback: keyword heuristic)          |
                                 |
                    selected AdvisorCategories
                                 |
        +----------+----------+-----+----------+----------+
        |          |          |     |          |          |
   budget-cf   debt-mgmt  invest  retire-tax  insurance  goal-plan
   advisor     advisor    advisor  advisor    advisor    advisor
        \         \         \        \         \         /
         \---------\---------\--------\---------\---------/
                    each advisor:
                      1. compute baseline metrics (tools, deterministic)
                      2. build system prompt + profile summary
                      3. LLM call (JSON mode) -> parse -> validate
                      4. graceful fallback synthesizer on any failure
                                 |
                        Orchestrator.aggregate
              (prioritize recs, headline, next steps, disclaimers)
                                 |
                      FinanceConsultation (Zod-validated)
```

## Data flow & guarantees
1. **Type-safe config** — Zod-validated at startup; invalid config fails loudly.
2. **Deterministic compute layer** — 13 financial tools, JSON-Schema-validated inputs/outputs, cached.
3. **Provider-agnostic LLM** — OpenAI-compatible transport, retry + backoff + endpoint failover.
4. **Context budgeting** — every LLM call passes through `ContextManager` to stay within token limits.
5. **Graceful degradation** — router, advisors, and aggregation all have deterministic fallbacks; the skill ALWAYS returns a schema-valid consultation, even with zero LLM connectivity.
6. **Hook lifecycle** — `before`/`after` events for consultation, router, advisor, tool, llm, plus `error` and `context.compressed`.
7. **Audit/metrics/events** — built-in hooks for compliance audit trail, token timing metrics, and a typed event emitter for external subscribers.

## Module map
```
src/
  config/      type-safe config (Zod schema, env overrides, defaults, feature flags)
  core/        runtime, logger, LLM client, context manager, errors, result, tokens
  types/       finance, session, messages domain types (Zod-validated)
  tools/       tool registry + 13 financial calculator tools + JSON-schema validator
  hooks/       lifecycle hooks, typed emitter, registry, built-in audit/metrics/events
  agents/      orchestrator router, 6 sub-advisors, advisor-runner, metrics, profile summary
  registry/    skill agent registry + consultation engine + composition root (buildSkill)
  index.ts     public API barrel
config/        JSON config + schema (env, defaults, feature flags)
references/    domain knowledge + prompt base-templates (RAG grounding)
assets/        system diagrams + JSON schemas
scripts/       setup, seed, demo, validate, clean
```
