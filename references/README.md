# References

Domain knowledge and prompt base-templates used for agent grounding.

## Domain guidelines (`domain/`)
- `budget-guidelines.md` — budgeting, cash flow, 50/30/20, savings rate tiers.
- `debt-guidelines.md` — payoff strategies, APR thresholds, consolidation, ratios.
- `investing-guidelines.md` — asset allocation, diversification, compounding, real returns.
- `retirement-guidelines.md` — tax-advantaged accounts, withdrawals, inflation, tax optimization.
- `insurance-guidelines.md` — life/disability/health coverage, liability, re-evaluation triggers.
- `savings-guidelines.md` — emergency funds, goal prioritization, on-track assessment.

## Prompt base-templates (`prompts/`)
- `router-base.md` — orchestrator routing system prompt contract.
- `advisor-base.md` — shared sub-advisor system prompt contract.

## Usage
Advisor system prompts embed concise domain rules at runtime (see `src/agents/advisors/advisors.ts`).
The full templates here document the canonical contract and can be loaded by hosts that prefer
file-driven prompts over the built-in embedded versions. Recommendation `references` fields cite
these files so consumers can trace advice back to its grounding source.
