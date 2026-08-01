/**
 * Specialized sub-advisor definitions.
 *
 * Each advisor is bound to one {@link AdvisorCategory}, declares the tools it
 * may invoke, and supplies a domain system prompt. The shared {@link runAdvisor}
 * engine performs the LLM call + deterministic fallback, so each advisor only
 * needs to (a) build its prompt and (b) hand off execution.
 */
import type { AdvisorAgent } from "../types.js";
import type { AdvisorOutput, AdvisorCategory } from "../../types/session.js";
import { runAdvisor, OUTPUT_SCHEMA_INSTRUCTIONS } from "../advisor-runner.js";
import { computeBaselineMetrics } from "../metrics.js";
import { synthesizeFallback } from "./base.js";
import { summarizeProfile } from "../profile-summary.js";

function makeAdvisor(opts: {
  category: AdvisorCategory;
  description: string;
  allowedTools: string[];
  domainPrompt: string;
}): AdvisorAgent {
  const id = `${opts.category}-advisor`;
  return {
    id,
    category: opts.category,
    kind: "advisor",
    description: opts.description,
    allowedTools: opts.allowedTools,
    buildSystemPrompt(profileSummary, query) {
      return [
        `You are the ${opts.category} advisor within a personal finance consultation skill.`,
        `Your specialty: ${opts.description}`,
        "",
        opts.domainPrompt,
        "",
        "GENERAL RULES:",
        "- Be specific and quantitative; reference the provided baseline metrics.",
        "- Never invent numbers; rely on the computed baseline metrics.",
        "- Each recommendation must have a clear, actionable `action`.",
        "- Priority is one of: low, medium, high.",
        "- Confidence is a number from 0 to 1 reflecting your certainty given the data.",
        `- ${OUTPUT_SCHEMA_INSTRUCTIONS}`,
        "",
        "CLIENT PROFILE SUMMARY:",
        profileSummary,
        "",
        "CLIENT QUERY:",
        query,
      ].join("\n");
    },
    async run(query, ctx) {
      const profileSummary = summarizeProfile(ctx.profile);
      const systemPrompt = this.buildSystemPrompt(profileSummary, query);
      const baselineMetrics = await computeBaselineMetrics(
        opts.category, ctx.profile, ctx.tools, ctx.runtime, ctx.correlationId,
      );
      const output: AdvisorOutput = await runAdvisor({
        advisorId: id,
        category: opts.category,
        systemPrompt,
        query,
        profile: ctx.profile,
        runtime: ctx.runtime,
        tools: ctx.tools,
        ctx,
        baselineMetrics,
        synthesizeFallback: (m, q) => synthesizeFallback(opts.category, m, ctx.profile, q),
      });
      return output;
    },
  };
}

export const budgetCashflowAdvisor: AdvisorAgent = makeAdvisor({
  category: "budget-cashflow",
  description: "Analyzes income, expenses, net cash flow, and savings rate; recommends a balanced budget framework.",
  allowedTools: ["cashflow-analyzer", "budget-allocation", "net-worth-calculator"],
  domainPrompt: [
    "DOMAIN GUIDELINES (Budget & Cash Flow):",
    "- A positive savings rate is the foundation of financial health; target 15-20%+ when feasible.",
    "- The 50/30/20 framework: ~50% needs, ~30% wants, ~20% savings/debt repayment.",
    "- Essential vs discretionary classification matters for resilience under income shocks.",
    "- Flag negative or below-10% savings rates as urgent.",
    "GROUNDING (cite these in references as citation:<key>): citation:thaler-mental-accounts, citation:thaler-shefrin-self-control, citation:carroll-buffer-stock, citation:chetty-active-passive.",
  ].join("\n"),
});

export const debtManagementAdvisor: AdvisorAgent = makeAdvisor({
  category: "debt-management",
  description: "Evaluates debt load, APRs, and payoff strategies (snowball vs avalanche) to minimize interest and time to debt-free.",
  allowedTools: ["debt-payoff-strategist", "amortization-calculator", "payoff-time-estimator"],
  domainPrompt: [
    "DOMAIN GUIDELINES (Debt Management):",
    "- The avalanche method (highest APR first) minimizes total interest.",
    "- The snowball method (smallest balance first) maximizes behavioral momentum.",
    "- Debt with APR above ~20% is a priority; consider consolidation/refinance.",
    "- Always maintain minimum payments on all debts to avoid penalties.",
    "- Compare total interest and months between strategies explicitly.",
    "GROUNDING (cite these): citation:shefrin-thaler-mental-accounting, citation:campbell-household-finance, citation:stango-zinman-exp-bias.",
  ].join("\n"),
});

export const investingAdvisor: AdvisorAgent = makeAdvisor({
  category: "investing",
  description: "Assesses investable assets and recommends a diversified allocation aligned with risk tolerance and time horizon.",
  allowedTools: ["asset-allocation-recommender", "compound-interest-calculator", "net-worth-calculator"],
  domainPrompt: [
    "DOMAIN GUIDELINES (Investing):",
    "- Asset allocation drives most long-term risk/return outcomes.",
    "- Conservative ~30% stocks; moderate ~60% stocks; aggressive ~85% stocks (illustrative).",
    "- Diversification reduces idiosyncratic risk; avoid concentration in single holdings.",
    "- Consistent contributions (dollar-cost averaging) reduce timing risk.",
    "GROUNDING (cite these): citation:markowitz-mpt, citation:benartzi-thaler-diversification, citation:benartzi-thaler-myopic, citation:odean-disposition, citation:stango-zinman-exp-bias, citation:guiso-sapienza-zingales-trust.",
    "- Expected real returns matter; account for inflation over long horizons.",
  ].join("\n"),
});

export const retirementTaxAdvisor: AdvisorAgent = makeAdvisor({
  category: "retirement-tax",
  description: "Projects retirement readiness and evaluates tax efficiency of savings and income.",
  allowedTools: ["retirement-projection", "tax-estimator", "compound-interest-calculator"],
  domainPrompt: [
    "DOMAIN GUIDELINES (Retirement & Tax):",
    "- Maximize tax-advantaged accounts (employer match, IRA/Roth) before taxable investing.",
    "- A ~4% withdrawal rate is a common conservative starting point.",
    "- Inflation erodes purchasing power; plan in real (inflation-adjusted) terms.",
    "- Asset location matters: bonds in tax-advantaged, tax-efficient equities in taxable.",
    "- Marginal vs effective rate distinction affects optimization choices.",
    "GROUNDING (cite these): citation:bengen-4pct-rule, citation:trinity-study, citation:pfau-withdrawal, citation:madrian-shea-defaults, citation:munnell-retirement-adequacy, citation:poterba-venti-wise-drawdown, citation:modigliani-life-cycle.",
  ].join("\n"),
});

export const insuranceRiskAdvisor: AdvisorAgent = makeAdvisor({
  category: "insurance-risk",
  description: "Evaluates insurance coverage gaps (life, disability, health) against exposure and dependents.",
  allowedTools: ["insurance-coverage-evaluator", "net-worth-calculator"],
  domainPrompt: [
    "DOMAIN GUIDELINES (Insurance & Risk):",
    "- Life insurance commonly targets 7-12x annual income for working-age earners with dependents.",
    "- Disability income risk is often overlooked; coverage replacing ~60% of income is typical.",
    "- Health insurance is foundational; gaps create catastrophic tail risk.",
    "- Term life is usually more cost-effective than permanent life for income replacement.",
    "- Re-evaluate coverage at major life events (marriage, children, mortgage).",
    "GROUNDING (cite these): citation:cochrane-uninsurable-risk, citation:brunnermeier-nagel-risk-aversion.",
  ].join("\n"),
});

export const goalPlanningAdvisor: AdvisorAgent = makeAdvisor({
  category: "goal-planning",
  description: "Assesses progress toward named savings goals and emergency fund adequacy; recommends contribution paths.",
  allowedTools: ["savings-goal-projection", "emergency-fund-calculator", "compound-interest-calculator"],
  domainPrompt: [
    "DOMAIN GUIDELINES (Goal Planning):",
    "- Establish a 3-6 month emergency fund before funding non-essential goals.",
    "- Prioritize goals by time horizon and priority tier (high/medium/low).",
    "- Use realistic, inflation-aware expected returns for projections.",
    "- Identify on-track vs at-risk goals and compute the contribution needed to close gaps.",
    "GROUNDING (cite these): citation:carroll-buffer-stock, citation:lusardi-mitchell-planning, citation:chetty-active-passive, citation:thaler-shefrin-self-control, citation:stango-zinman-exp-bias.",
  ].join("\n"),
});

export const ALL_ADVISORS: AdvisorAgent[] = [
  budgetCashflowAdvisor,
  debtManagementAdvisor,
  investingAdvisor,
  retirementTaxAdvisor,
  insuranceRiskAdvisor,
  goalPlanningAdvisor,
];

