/**
 * Generic deterministic fallback synthesizer.
 *
 * When an LLM call is unavailable or returns unusable output, each advisor
 * falls back to a rule-based synthesis of its computed metrics. This keeps the
 * skill functional (and useful) even with zero LLM connectivity, while clearly
 * flagging `fallbackUsed: true` so consumers know the response is heuristic.
 */
import type { AdvisorOutput, AdvisorCategory, Recommendation } from "../../types/session.js";
import type { FinancialProfile } from "../../types/finance.js";
import { toMonthly } from "../../types/finance.js";

export interface FallbackSpec {
  category: AdvisorCategory;
  summary: string;
  findings: string[];
  recommendations: Recommendation[];
  confidence: number;
}

/**
 * Build a category-specific fallback {@link AdvisorOutput} from metrics + profile.
 */
export function synthesizeFallback(
  category: AdvisorCategory,
  metrics: Record<string, string | number | boolean>,
  profile: FinancialProfile,
  _query: string,
): AdvisorOutput {
  const spec = buildSpec(category, metrics, profile);
  return {
    advisorId: `${category}-advisor`,
    category,
    summary: spec.summary,
    findings: spec.findings,
    recommendations: spec.recommendations,
    metrics,
    confidence: spec.confidence,
    fallbackUsed: true,
    citations: [],
  };
}

function num(metrics: Record<string, string | number | boolean>, key: string): number | undefined {
  const v = metrics[key];
  return typeof v === "number" ? v : undefined;
}

function buildSpec(category: AdvisorCategory, m: Record<string, string | number | boolean>, p: FinancialProfile): FallbackSpec {
  const monthlyIncome = p.annualIncomeSources.reduce((a, s) => a + toMonthly(s.amount, s.frequency), 0);
  const monthlyExpenses = p.monthlyExpenses.reduce((a, e) => a + toMonthly(e.amount, e.frequency), 0);
  const savingsRate = monthlyIncome > 0 ? (monthlyIncome - monthlyExpenses) / monthlyIncome : 0;

  switch (category) {
    case "budget-cashflow": {
      const findings: string[] = [];
      findings.push(`Monthly net cash flow is ${m["monthlyNetCashflow"] ?? "n/a"} (savings rate ${m["savingsRate"] ?? "n/a"}%).`);
      if (savingsRate < 0) findings.push("Expenses exceed income: cash flow is negative.");
      else if (savingsRate < 0.1) findings.push("Savings rate below 10% — limited buffer for goals or shocks.");
      else findings.push("Savings rate is healthy.");
      const recs: Recommendation[] = [];
      if (savingsRate < 0) {
        recs.push({ title: "Restore positive cash flow", rationale: "Negative cash flow depletes assets and compounds debt.", action: "Cut discretionary spending or increase income to bring monthly net cash flow above zero.", priority: "high", references: ["citation:thaler-shefrin-self-control"] });
      } else if (savingsRate < 0.1) {
        recs.push({ title: "Raise savings rate to at least 10-15%", rationale: "A higher savings rate accelerates emergency fund and goal funding.", action: "Trim non-essential expenses and automate the savings delta.", priority: "medium", references: ["citation:chetty-active-passive"] });
      }
      recs.push({ title: "Apply a 50/30/20 framework", rationale: "Balanced budgeting prevents overspending in any category.", action: "Allocate ~50% needs, 30% wants, 20% savings/debt.", priority: "medium", references: ["citation:thaler-mental-accounts", "citation:thaler-shefrin-self-control"] });
      return { category, summary: "Cash flow analyzed with a rule-based budget framework.", findings, recommendations: recs, confidence: 0.7 };
    }
    case "debt-management": {
      const findings: string[] = [];
      findings.push(`Total debt: ${m["totalDebt"] ?? "n/a"}; highest APR: ${m["highestApr"] ?? "n/a"}%.`);
      if ((num(m, "snowball:totalMonths") ?? Infinity) < (num(m, "avalanche:totalMonths") ?? Infinity)) {
        findings.push("Avalanche payoff minimizes total interest; snowball may build momentum psychologically.");
      }
      const recs: Recommendation[] = [];
      recs.push({ title: "Prioritize the avalanche method for cost", rationale: "Paying highest-APR debt first minimizes total interest paid.", action: "Direct extra payments to the highest-APR balance while maintaining minimums on the rest.", priority: "high", references: ["citation:shefrin-thaler-mental-accounting"] });
      if ((m["highestApr"] as number | undefined ?? 0) > 20) {
        recs.push({ title: "Refinance or consolidate high-interest debt", rationale: "APRs above ~20% indicate costly revolving debt.", action: "Explore balance transfer, personal loan consolidation, or lower-rate alternatives.", priority: "high", references: ["citation:campbell-household-finance"] });
      }
      return { category, summary: "Debt payoff strategy assessed via snowball and avalanche simulation.", findings, recommendations: recs, confidence: 0.7 };
    }
    case "investing": {
      const findings: string[] = [];
      findings.push(`Investable assets: ${m["investable"] ?? "n/a"}; recommended allocation by risk tolerance ${p.riskTolerance}.`);
      const recs: Recommendation[] = [];
      recs.push({ title: "Diversify according to risk tolerance", rationale: "Allocation controls most of a portfolio's risk and return.", action: `Use an approximate ${p.riskTolerance} allocation across stocks, bonds, cash, and alternatives.`, priority: "medium", references: ["citation:markowitz-mpt"] });
      recs.push({ title: "Maintain consistent contributions", rationale: "Dollar-cost averaging reduces timing risk and harnesses compounding.", action: "Automate recurring contributions aligned with cash flow.", priority: "medium", references: ["citation:stango-zinman-exp-bias"] });
      return { category, summary: "Investment posture assessed against risk tolerance.", findings, recommendations: recs, confidence: 0.65 };
    }
    case "retirement-tax": {
      const findings: string[] = [];
      if (m["nominalNestEgg"] !== undefined) findings.push(`Projected nominal nest egg: ${m["nominalNestEgg"]}.`);
      findings.push(`Estimated effective tax rate: ${m["effectiveRate"] ?? "n/a"}%, marginal: ${m["marginalRate"] ?? "n/a"}%.`);
      const recs: Recommendation[] = [];
      recs.push({ title: "Maximize tax-advantaged retirement contributions", rationale: "Tax-deferred growth materially improves long-term outcomes.", action: "Contribute up to the match and consider IRA/Roth options.", priority: "high", references: ["citation:madrian-shea-defaults", "citation:munnell-retirement-adequacy"] });
      recs.push({ title: "Plan for inflation in retirement", rationale: "Real purchasing power matters more than nominal dollars.", action: "Use a conservative real return and a safe withdrawal rate (e.g. ~4%).", priority: "medium", references: ["citation:bengen-4pct-rule", "citation:pfau-withdrawal"] });
      return { category, summary: "Retirement readiness and tax posture assessed.", findings, recommendations: recs, confidence: 0.65 };
    }
    case "insurance-risk": {
      const findings: string[] = [];
      findings.push(`Recommended life coverage: ${m["recommendedLifeCoverage"] ?? "n/a"}; gap: ${m["lifeCoverageGap"] ?? "n/a"}.`);
      const recs: Recommendation[] = [];
      if ((num(m, "lifeCoverageGap") ?? 0) > 0) {
        recs.push({ title: "Close the life insurance coverage gap", rationale: "Underinsurance shifts risk to dependents.", action: "Increase term life coverage to close the gap for the income-multiple period needed.", priority: "high", references: ["citation:cochrane-uninsurable-risk"] });
      }
      const hasDisability = p.insurance.some((i) => i.type === "disability");
      if (!hasDisability) {
        recs.push({ title: "Add disability income insurance", rationale: "Loss of income from disability is more common than premature death.", action: "Obtain coverage replacing ~60% of income.", priority: "medium", references: ["citation:cochrane-uninsurable-risk"] });
      }
      return { category, summary: "Insurance coverage evaluated against rules of thumb.", findings, recommendations: recs, confidence: 0.6 };
    }
    case "goal-planning":
    default: {
      const findings: string[] = [];
      findings.push(`Emergency fund status: ${m["emergencyFund:status"] ?? "n/a"} (${m["emergencyFund:currentMonthsCovered"] ?? "n/a"} months covered).`);
      const recs: Recommendation[] = [];
      if ((m["emergencyFund:status"] as string | undefined) !== "met" && (m["emergencyFund:status"] as string | undefined) !== "exceeded") {
        recs.push({ title: "Build a 3-6 month emergency fund first", rationale: "Liquidity prevents debt spirals when income shocks occur.", action: `Shortfall is ${m["emergencyFund:shortfall"] ?? "n/a"}; automate monthly transfers to reach the target.`, priority: "high", references: ["citation:carroll-buffer-stock"] });
      }
      for (const g of p.goals.slice(0, 3)) {
        const onTrack = m[`goal:${g.name}:onTrack`];
        if (onTrack === false) {
          recs.push({ title: `Catch up goal: ${g.name}`, rationale: "Projected value falls short of the target.", action: `Increase contribution to ${m[`goal:${g.name}:requiredMonthlyContribution`] ?? "the required amount"} per month.`, priority: "medium", references: ["citation:lusardi-mitchell-planning", "citation:stango-zinman-exp-bias"] });
        }
      }
      return { category, summary: "Savings goals and emergency fund assessed.", findings, recommendations: recs, confidence: 0.7 };
    }
  }
}

