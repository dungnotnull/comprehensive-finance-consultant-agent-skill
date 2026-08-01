/**
 * Deterministic baseline-metric computation per advisor category.
 *
 * Each advisor runs its allowed tools against the profile to produce a
 * validated, hallucination-free metrics block. These metrics are (a) shown to
 * the LLM as grounding context and (b) force-merged into the final advisor
 * output so numbers are never invented by the model.
 */
import type { FinancialProfile } from "../types/finance.js";
import { toMonthly } from "../types/finance.js";
import type { ToolRegistry } from "../tools/registry.js";
import type { ToolContext } from "../tools/types.js";
import type { Runtime } from "../core/runtime.js";

async function call(tools: ToolRegistry, name: string, input: unknown, ctx: ToolContext): Promise<Record<string, unknown> | { __error: string }> {
  const r = await tools.execute(name, input, ctx);
  if (!r.ok) return { __error: r.error.message };
  return r.value as Record<string, unknown>;
}

export async function computeBaselineMetrics(
  category: string,
  profile: FinancialProfile,
  tools: ToolRegistry,
  runtime: Runtime,
  correlationId: string,
): Promise<Record<string, string | number | boolean>> {
  const ctx: ToolContext = { runtime, profile, correlationId };
  const metrics: Record<string, string | number | boolean> = {};
  const monthlyIncome = profile.annualIncomeSources.reduce((a, s) => a + toMonthly(s.amount, s.frequency), 0);
  const monthlyExpenses = profile.monthlyExpenses.reduce((a, e) => a + toMonthly(e.amount, e.frequency), 0);
  const liquidSavings = profile.assets.filter((a) => a.liquid).reduce((a, x) => a + x.value, 0);

  switch (category) {
    case "budget-cashflow": {
      const cf = await call(tools, "cashflow-analyzer", { profile }, ctx);
      const budget = await call(tools, "budget-allocation", { monthlyNetIncome: monthlyIncome }, ctx);
      metrics.monthlyIncome = round(monthlyIncome);
      metrics.monthlyExpenses = round(monthlyExpenses);
      metrics.netCashflow = round(monthlyIncome - monthlyExpenses);
      metrics.savingsRate = percent(monthlyIncome - monthlyExpenses, monthlyIncome);
      Object.assign(metrics, flatten(cf), flatten(budget));
      break;
    }
    case "debt-management": {
      const totalBalance = profile.liabilities.reduce((a, l) => a + l.balance, 0);
      const maxApr = profile.liabilities.reduce((m, l) => Math.max(m, l.apr), 0);
      const snowball = await call(tools, "debt-payoff-strategist", {
        liabilities: profile.liabilities.map((l) => ({ name: l.name, balance: l.balance, apr: l.apr, minPayment: l.minPayment })),
        extraPayment: Math.max(0, monthlyIncome - monthlyExpenses) * 0.2,
        strategy: "snowball",
      }, ctx);
      const avalanche = await call(tools, "debt-payoff-strategist", {
        liabilities: profile.liabilities.map((l) => ({ name: l.name, balance: l.balance, apr: l.apr, minPayment: l.minPayment })),
        extraPayment: Math.max(0, monthlyIncome - monthlyExpenses) * 0.2,
        strategy: "avalanche",
      }, ctx);
      metrics.totalDebt = round(totalBalance);
      metrics.highestApr = round(maxApr);
      Object.assign(metrics, flatten(snowball, "snowball"), flatten(avalanche, "avalanche"));
      break;
    }
    case "investing": {
      const investable = profile.assets.filter((a) => a.type === "investment-brokerage" || a.type === "retirement").reduce((a, x) => a + x.value, 0);
      const alloc = await call(tools, "asset-allocation-recommender", { riskTolerance: profile.riskTolerance, totalInvestable: investable }, ctx);
      const compound = await call(tools, "compound-interest-calculator", {
        presentValue: investable, periodicContribution: Math.max(0, monthlyIncome - monthlyExpenses) * 0.3,
        annualReturnPct: 7, years: 10, contributionFrequency: "monthly",
      }, ctx);
      metrics.investable = round(investable);
      Object.assign(metrics, flatten(alloc), flatten(compound));
      break;
    }
    case "retirement-tax": {
      if (profile.age !== undefined) {
        const retirement = await call(tools, "retirement-projection", {
          currentAge: profile.age, retirementAge: 65,
          currentSavings: profile.assets.filter((a) => a.type === "retirement").reduce((x, a) => x + a.value, 0),
          monthlyContribution: Math.max(0, monthlyIncome - monthlyExpenses) * 0.25,
          annualReturnPct: 7,
        }, ctx);
        Object.assign(metrics, flatten(retirement));
      }
      const annualIncome = monthlyIncome * 12;
      const tax = await call(tools, "tax-estimator", { taxableIncome: annualIncome, filingStatus: "single" }, ctx);
      metrics.annualIncome = round(annualIncome);
      Object.assign(metrics, flatten(tax));
      break;
    }
    case "insurance-risk": {
      const annualIncome = monthlyIncome * 12;
      const existingLife = profile.insurance.filter((i) => i.type === "life").reduce((a, i) => a + (i.coverageLimit ?? 0), 0);
      const ins = await call(tools, "insurance-coverage-evaluator", {
        incomeMultiple: 10, annualIncome, existingLifeCoverage: existingLife,
        dependents: 1, hasDisability: profile.insurance.some((i) => i.type === "disability"),
        hasHealth: profile.insurance.some((i) => i.type === "health"),
      }, ctx);
      Object.assign(metrics, flatten(ins));
      break;
    }
    case "goal-planning": {
      if (profile.goals.length > 0) {
        for (const g of profile.goals.slice(0, 3)) {
          const years = yearsUntil(g.targetDate);
          if (years > 0) {
            const proj = await call(tools, "savings-goal-projection", {
              targetAmount: g.targetAmount, currentSavings: g.currentAmount,
              monthlyContribution: Math.max(0, monthlyIncome - monthlyExpenses) * 0.3,
              annualReturnPct: 6, targetYears: years,
            }, ctx);
            Object.assign(metrics, flatten(proj, `goal:${g.name}:`));
          }
        }
      }
      const ef = await call(tools, "emergency-fund-calculator", {
        monthlyExpenses, liquidSavings, targetMonths: 6,
      }, ctx);
      Object.assign(metrics, flatten(ef, "emergencyFund:"));
      break;
    }
    default:
      break;
  }
  return metrics;
}

function flatten(obj: Record<string, unknown> | { __error: string }, prefix = ""): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      out[`${prefix}${k}`] = v;
    }
  }
  return out;
}

function round(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function percent(n: number, d: number): number {
  if (d <= 0) return 0;
  return Math.round((n / d) * 1000) / 10;
}
function yearsUntil(dateStr: string): number {
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return 0;
  const now = new Date();
  const ms = target.getTime() - now.getTime();
  return Math.max(0, ms / (1000 * 60 * 60 * 24 * 365.25));
}

