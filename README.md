# Finance Consultant Skill

A comprehensive, production-grade **personal finance consultant** skill built with a
modular agent architecture: a chain-of-thought router orchestrating six specialized
sub-advisor agents over a deterministic financial-calculator tool layer, instrumented
with a hook lifecycle and designed for graceful degradation.

> ⚠️ **Disclaimer**: Outputs are informational and educational only — not personalized
> financial, tax, or legal advice. Consult a licensed professional before acting.

## Highlights

- **Flexible agent & skill architecture** — a modular skill-registry pattern with a
  chain-of-thought router (`orchestrator`) dispatching to six domain sub-advisors
  (`budget-cashflow`, `debt-management`, `investing`, `retirement-tax`,
  `insurance-risk`, `goal-planning`).
- **Rich, schema-validated tools** — 13 deterministic financial calculators (net
  worth, cash flow, emergency fund, debt snowball/avalanche, amortization, compound
  growth, retirement projection, savings goals, allocation, tax, insurance, budget).
- **Production-grade reliability** — provider-agnostic LLM client with retry, backoff,
  and endpoint failover; context-window budgeting; structured JSON logging; isolated
  hook execution; and **deterministic fallbacks** so a schema-valid consultation is
  *always* returned, even with zero LLM connectivity.
- **Type-safe configuration** — Zod-validated config with environment overrides and
  feature flags.
- **No placeholders** — 100% functional, production-ready code.
- **Research-grounded** — every recommendation cites published research; consultations
  carry a deduplicated citations block. See RESEARCH-PAPER-KNOWLEDGE-BRAIN.md (29 papers).
- **RAG grounding layer** — offline, dependency-free retrieval injects relevant
  eferences/domain snippets into each advisor's prompt (toggle via enableRagGrounding).
- **Pluggable tax jurisdictions** — TaxProviderRegistry (us-federal, flat-10, uk-income);
  the 	ax-estimator tool switches by jurisdiction.
- **Session persistence** — memory, filesystem, or SQLite stores with engine save/resume
  (Skill.loadSession / Skill.listSessions).
  carry a deduplicated `citations` block. See `RESEARCH-PAPER-KNOWLEDGE-BRAIN.md` (29 papers).

## Quick start

```bash
npm install
npm run setup        # install + typecheck + build + validate
npm run demo         # end-to-end demo (works with no API key via fallback)
npm run seed         # write sample profiles to assets/seed/
npm run diagnostics  # pre-flight health check
npm test             # formula unit tests + integration validation
```

Set `OPENAI_API_KEY` (and optionally `LLM_MODEL`, `LLM_BASE_URL`) to enable live LLM
reasoning. Without a key, the skill still runs using deterministic, rule-based
fallbacks for every advisor and the router.

## Programmatic use

```ts
import { buildSkill } from "finance-consultant-skill";

const skill = buildSkill();
const consultation = await skill.consult({
  query: "Help me balance debt payoff, a house down payment, and retirement.",
  profile: { clientId: "c1", currency: "USD", riskTolerance: "moderate",
             /* ... FinancialProfile ... */ },
  focusAreas: ["debt-management", "goal-planning", "retirement-tax"],
});

console.log(consultation.headlineSummary);
for (const r of consultation.prioritizedRecommendations) {
  console.log(`[${r.priority}] ${r.title} — ${r.action}`);
}
```

## Project structure

```
src/
  config/   type-safe config (Zod schema, env overrides, defaults, feature flags)
  core/     runtime, logger, LLM client, context manager, errors, result, tokens
  types/    finance, session, messages domain types (Zod-validated)
  tools/    tool registry + 13 financial tools + JSON-schema validator
  hooks/    lifecycle hooks, typed emitter, registry, built-in audit/metrics/events
  agents/   orchestrator router, 6 sub-advisors, advisor-runner, metrics
  registry/ skill agent registry + consultation engine + composition root
config/    JSON config + schema (defaults, feature flags)
references/ domain knowledge + prompt base-templates (grounding)
assets/     system diagrams + JSON schemas + seed fixtures
scripts/    setup, seed, demo, validate, clean
SKILL.md    skill registry & contract documentation
```

## Testing & validation

```bash
npm test          # offline self-validation suite (registry, tools, LLM mock, fallback)
```

The suite validates: registry consistency, deterministic tool math, the LLM success
path via a mock transport, the graceful fallback path, and output schema compliance.

## Configuration

See `.env.example` for all environment variables. Config is validated at startup; an
invalid or partial configuration fails loudly rather than degrading silently. See
`SKILL.md` for the full configuration and feature-flag reference.

## License

MIT — see `LICENSE`.
