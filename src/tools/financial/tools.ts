/**
 * Financial calculator tools.
 *
 * Each export is a complete {@link ToolDefinition}. Together they cover the
 * computational backbone of a personal finance consultation: net worth, cash
 * flow, emergency fund, debt payoff, amortization, compound growth,
 * retirement projection, savings goals, asset allocation, taxes, insurance
 * coverage, and budget allocation.
 */
import type { ToolDefinition } from "../types.js";
import { ok } from "../../core/result.js";
import {
  roundCurrency,
  aprToPeriodicRate,
  futureValue,
  futureValueAnnuity,
  amortizationSchedule,
  periodsToPayoff,
  totalInterestPaid,
  requiredPayment,
  type AmortizationRow,
} from "./formulas.js";
import { toMonthly, type FinancialProfile } from "../../types/finance.js";

/* 1. Net worth */
export const netWorthTool: ToolDefinition<{ profile: FinancialProfile }, {
  totalAssets: number; totalLiabilities: number; netWorth: number; liquidNetWorth: number; breakdown: Record<string, number>;
}> = {
  name: "net-worth-calculator",
  description: "Computes total assets, total liabilities, net worth, and liquid net worth from a client financial profile.",
  category: "balance-sheet",
  deterministic: true,
  inputSchema: {
    type: "object", required: ["profile"], additionalProperties: false,
    properties: {
      profile: { type: "object", required: ["clientId", "currency", "riskTolerance"],
        properties: {
          clientId: { type: "string" }, currency: { type: "string" },
          riskTolerance: { type: "string", enum: ["conservative", "moderate", "aggressive"] },
          assets: { type: "array", items: { type: "object" } },
          liabilities: { type: "array", items: { type: "object" } } } } } },
  outputSchema: {
    type: "object", required: ["totalAssets", "totalLiabilities", "netWorth", "liquidNetWorth", "breakdown"],
    properties: { totalAssets: { type: "number" }, totalLiabilities: { type: "number" }, netWorth: { type: "number" }, liquidNetWorth: { type: "number" }, breakdown: { type: "object" } } },
  execute({ profile }) {
    const totalAssets = profile.assets.reduce((a, x) => a + x.value, 0);
    const totalLiabilities = profile.liabilities.reduce((a, x) => a + x.balance, 0);
    const liquidAssets = profile.assets.filter((a) => a.liquid).reduce((a, x) => a + x.value, 0);
    const breakdown: Record<string, number> = {};
    for (const a of profile.assets) breakdown[`asset:${a.name}`] = roundCurrency(a.value);
    for (const l of profile.liabilities) breakdown[`liability:${l.name}`] = roundCurrency(-l.balance);
    return ok({
      totalAssets: roundCurrency(totalAssets), totalLiabilities: roundCurrency(totalLiabilities),
      netWorth: roundCurrency(totalAssets - totalLiabilities), liquidNetWorth: roundCurrency(liquidAssets - totalLiabilities),
      breakdown });
  },
};

/* 2. Cash flow analyzer */
export const cashflowTool: ToolDefinition<{ profile: FinancialProfile }, {
  monthlyIncome: number; monthlyExpenses: number; monthlyNetCashflow: number; annualNetCashflow: number; savingsRate: number; expenseBreakdown: Record<string, number>;
}> = {
  name: "cashflow-analyzer",
  description: "Analyzes monthly income, expenses, net cash flow, savings rate, and expense breakdown from a profile.",
  category: "budget-cashflow",
  deterministic: true,
  inputSchema: { type: "object", required: ["profile"], additionalProperties: false,
    properties: { profile: { type: "object", required: ["clientId"], properties: { clientId: { type: "string" } } } } },
  outputSchema: { type: "object", required: ["monthlyIncome", "monthlyExpenses", "monthlyNetCashflow", "annualNetCashflow", "savingsRate", "expenseBreakdown"],
    properties: { monthlyIncome: { type: "number" }, monthlyExpenses: { type: "number" }, monthlyNetCashflow: { type: "number" }, annualNetCashflow: { type: "number" }, savingsRate: { type: "number" }, expenseBreakdown: { type: "object" } } },
  execute({ profile }) {
    const monthlyIncome = profile.annualIncomeSources.reduce((a, s) => a + toMonthly(s.amount, s.frequency), 0);
    const expenseBreakdown: Record<string, number> = {};
    let monthlyExpenses = 0;
    for (const e of profile.monthlyExpenses) {
      const m = toMonthly(e.amount, e.frequency);
      monthlyExpenses += m;
      expenseBreakdown[e.category] = roundCurrency((expenseBreakdown[e.category] ?? 0) + m);
    }
    const monthlyNetCashflow = monthlyIncome - monthlyExpenses;
    const savingsRate = monthlyIncome > 0 ? (monthlyNetCashflow / monthlyIncome) * 100 : 0;
    return ok({
      monthlyIncome: roundCurrency(monthlyIncome), monthlyExpenses: roundCurrency(monthlyExpenses),
      monthlyNetCashflow: roundCurrency(monthlyNetCashflow), annualNetCashflow: roundCurrency(monthlyNetCashflow * 12),
      savingsRate: Math.round(savingsRate * 100) / 100, expenseBreakdown });
  },
};

/* 3. Emergency fund calculator */
export const emergencyFundTool: ToolDefinition<{
  monthlyExpenses: number; liquidSavings: number; targetMonths: number;
}, {
  currentMonthsCovered: number; targetAmount: number; shortfall: number; surplus: number; status: "insufficient" | "partial" | "met" | "exceeded";
}> = {
  name: "emergency-fund-calculator",
  description: "Evaluates an emergency fund against a target number of months of expenses.",
  category: "savings",
  deterministic: true,
  inputSchema: { type: "object", required: ["monthlyExpenses", "liquidSavings", "targetMonths"], additionalProperties: false,
    properties: { monthlyExpenses: { type: "number", minimum: 0 }, liquidSavings: { type: "number", minimum: 0 }, targetMonths: { type: "number", minimum: 1, maximum: 24 } } },
  outputSchema: { type: "object", required: ["currentMonthsCovered", "targetAmount", "shortfall", "surplus", "status"],
    properties: { currentMonthsCovered: { type: "number" }, targetAmount: { type: "number" }, shortfall: { type: "number" }, surplus: { type: "number" }, status: { type: "string", enum: ["insufficient", "partial", "met", "exceeded"] } } },
  execute({ monthlyExpenses, liquidSavings, targetMonths }) {
    const targetAmount = monthlyExpenses * targetMonths;
    const monthsCovered = monthlyExpenses > 0 ? liquidSavings / monthlyExpenses : 0;
    const diff = liquidSavings - targetAmount;
    let status: "insufficient" | "partial" | "met" | "exceeded";
    if (monthsCovered < 1) status = "insufficient";
    else if (diff < 0) status = "partial";
    else if (diff === 0) status = "met";
    else status = "exceeded";
    return ok({
      currentMonthsCovered: Math.round(monthsCovered * 100) / 100, targetAmount: roundCurrency(targetAmount),
      shortfall: roundCurrency(Math.max(0, -diff)), surplus: roundCurrency(Math.max(0, diff)), status });
  },
};

/* 4. Debt payoff strategist */
interface DebtInput {
  liabilities: Array<{ name: string; balance: number; apr: number; minPayment: number }>;
  extraPayment: number; strategy: "snowball" | "avalanche"; periodsPerYear?: number;
}
export const debtPayoffTool: ToolDefinition<DebtInput, {
  strategy: "snowball" | "avalanche"; totalInterest: number; totalMonths: number; paybackOrder: Array<{ name: string; months: number; interest: number }>;
}> = {
  name: "debt-payoff-strategist",
  description: "Simulates debt snowball vs avalanche payoff ordering with an extra monthly payment and reports total interest and time.",
  category: "debt-management",
  deterministic: true,
  inputSchema: { type: "object", required: ["liabilities", "extraPayment", "strategy"], additionalProperties: false,
    properties: { liabilities: { type: "array", items: { type: "object", required: ["name", "balance", "apr", "minPayment"],
      properties: { name: { type: "string" }, balance: { type: "number", minimum: 0 }, apr: { type: "number", minimum: 0 }, minPayment: { type: "number", minimum: 0 } } } },
      extraPayment: { type: "number", minimum: 0 }, strategy: { type: "string", enum: ["snowball", "avalanche"] }, periodsPerYear: { type: "integer", minimum: 1, maximum: 52 } } },
  outputSchema: { type: "object", required: ["strategy", "totalInterest", "totalMonths", "paybackOrder"],
    properties: { strategy: { type: "string", enum: ["snowball", "avalanche"] }, totalInterest: { type: "number" }, totalMonths: { type: "number" }, paybackOrder: { type: "array" } } },
  execute({ liabilities, extraPayment, strategy, periodsPerYear = 12 }) {
    const debts = liabilities.map((l) => ({ ...l, balanceLeft: l.balance, interestPaid: 0 }));
    let totalInterest = 0; let totalMonths = 0;
    const order: Array<{ name: string; months: number; interest: number }> = [];
    let guard = 0;
    while (debts.some((d) => d.balanceLeft > 0.005) && guard < 1200) {
      guard++;
      const active = debts.filter((d) => d.balanceLeft > 0.005);
      if (active.length === 0) break;
      for (const d of active) {
        const r = aprToPeriodicRate(d.apr, periodsPerYear);
        const interest = d.balanceLeft * r;
        d.interestPaid += interest; totalInterest += interest;
        const payment = Math.min(d.minPayment, d.balanceLeft + interest);
        d.balanceLeft = Math.max(0, d.balanceLeft + interest - payment);
      }
      const target = strategy === "snowball"
        ? active.reduce((min, d) => (d.balanceLeft < min.balanceLeft ? d : min))
        : active.reduce((max, d) => (d.apr > max.apr ? d : max));
      const apply = Math.min(extraPayment, target.balanceLeft);
      target.balanceLeft = Math.max(0, target.balanceLeft - apply);
      totalMonths += 1;
      for (const d of debts) {
        if (d.balanceLeft <= 0.005 && !order.find((o) => o.name === d.name)) {
          order.push({ name: d.name, months: totalMonths, interest: roundCurrency(d.interestPaid) });
        }
      }
    }
    return ok({ strategy, totalInterest: roundCurrency(totalInterest), totalMonths, paybackOrder: order });
  },
};

/* 5. Amortization calculator */
export const amortizationTool: ToolDefinition<{
  principal: number; apr: number; years: number; periodsPerYear?: number;
}, { payment: number; totalInterest: number; totalPaid: number; schedulePreview: AmortizationRow[] }> = {
  name: "amortization-calculator",
  description: "Computes the periodic payment, total interest, and amortization schedule for a fixed-rate loan.",
  category: "debt-management",
  deterministic: true,
  inputSchema: { type: "object", required: ["principal", "apr", "years"], additionalProperties: false,
    properties: { principal: { type: "number", minimum: 0 }, apr: { type: "number", minimum: 0 }, years: { type: "number", minimum: 0 }, periodsPerYear: { type: "integer", minimum: 1, maximum: 52 } } },
  outputSchema: { type: "object", required: ["payment", "totalInterest", "totalPaid", "schedulePreview"],
    properties: { payment: { type: "number" }, totalInterest: { type: "number" }, totalPaid: { type: "number" }, schedulePreview: { type: "array" } } },
  execute({ principal, apr, years, periodsPerYear = 12 }) {
    const periods = Math.round(years * periodsPerYear);
    const schedule = amortizationSchedule(principal, apr, periods, periodsPerYear);
    const payment = schedule.length > 0 ? schedule[0].payment : 0;
    const totalInterest = schedule.reduce((a, r) => a + r.interest, 0);
    const totalPaid = schedule.reduce((a, r) => a + r.payment, 0);
    return ok({ payment: roundCurrency(payment), totalInterest: roundCurrency(totalInterest), totalPaid: roundCurrency(totalPaid), schedulePreview: schedule.slice(0, 12) });
  },
};

/* 6. Compound interest calculator */
export const compoundInterestTool: ToolDefinition<{
  presentValue: number; periodicContribution: number; annualReturnPct: number; years: number; contributionFrequency: "monthly" | "annually";
}, { futureValue: number; totalContributions: number; totalGrowth: number }> = {
  name: "compound-interest-calculator",
  description: "Projects the future value of a present sum plus periodic contributions compounding at a given annual return.",
  category: "investing",
  deterministic: true,
  inputSchema: { type: "object", required: ["presentValue", "periodicContribution", "annualReturnPct", "years", "contributionFrequency"], additionalProperties: false,
    properties: { presentValue: { type: "number", minimum: 0 }, periodicContribution: { type: "number", minimum: 0 }, annualReturnPct: { type: "number" }, years: { type: "number", minimum: 0 }, contributionFrequency: { type: "string", enum: ["monthly", "annually"] } } },
  outputSchema: { type: "object", required: ["futureValue", "totalContributions", "totalGrowth"],
    properties: { futureValue: { type: "number" }, totalContributions: { type: "number" }, totalGrowth: { type: "number" } } },
  execute({ presentValue, periodicContribution, annualReturnPct, years, contributionFrequency }) {
    const periodsPerYear = contributionFrequency === "monthly" ? 12 : 1;
    const r = aprToPeriodicRate(annualReturnPct, periodsPerYear);
    const periods = Math.round(years * periodsPerYear);
    const fvPv = futureValue(presentValue, r, periods);
    const fvAnnuity = futureValueAnnuity(periodicContribution, r, periods);
    const fv = fvPv + fvAnnuity;
    const totalContributions = periodicContribution * periods;
    return ok({ futureValue: roundCurrency(fv), totalContributions: roundCurrency(totalContributions), totalGrowth: roundCurrency(fv - presentValue - totalContributions) });
  },
};

/* 7. Retirement projection */
export const retirementProjectionTool: ToolDefinition<{
  currentAge: number; retirementAge: number; currentSavings: number; monthlyContribution: number; annualReturnPct: number; annualInflationPct?: number; withdrawalRatePct?: number;
}, { yearsToRetirement: number; nominalNestEgg: number; realNestEgg: number; annualRetirementIncome: number; inflationAdjustedIncome: number }> = {
  name: "retirement-projection",
  description: "Projects a retirement nest egg and sustainable annual withdrawal income given current age, savings, and contributions.",
  category: "retirement-tax",
  deterministic: true,
  inputSchema: { type: "object", required: ["currentAge", "retirementAge", "currentSavings", "monthlyContribution", "annualReturnPct"], additionalProperties: false,
    properties: { currentAge: { type: "number", minimum: 0, maximum: 120 }, retirementAge: { type: "number", minimum: 0, maximum: 120 }, currentSavings: { type: "number", minimum: 0 }, monthlyContribution: { type: "number", minimum: 0 }, annualReturnPct: { type: "number" }, annualInflationPct: { type: "number", minimum: 0 }, withdrawalRatePct: { type: "number", minimum: 0, maximum: 100 } } },
  outputSchema: { type: "object", required: ["yearsToRetirement", "nominalNestEgg", "realNestEgg", "annualRetirementIncome", "inflationAdjustedIncome"],
    properties: { yearsToRetirement: { type: "number" }, nominalNestEgg: { type: "number" }, realNestEgg: { type: "number" }, annualRetirementIncome: { type: "number" }, inflationAdjustedIncome: { type: "number" } } },
  execute({ currentAge, retirementAge, currentSavings, monthlyContribution, annualReturnPct, annualInflationPct = 3, withdrawalRatePct = 4 }) {
    const years = Math.max(0, retirementAge - currentAge);
    const r = aprToPeriodicRate(annualReturnPct, 12);
    const periods = years * 12;
    const fvPv = futureValue(currentSavings, r, periods);
    const fvAnnuity = futureValueAnnuity(monthlyContribution, r, periods);
    const nominalNestEgg = fvPv + fvAnnuity;
    const realNestEgg = nominalNestEgg / Math.pow(1 + annualInflationPct / 100, years);
    const annualRetirementIncome = (nominalNestEgg * withdrawalRatePct) / 100;
    const inflationAdjustedIncome = annualRetirementIncome / Math.pow(1 + annualInflationPct / 100, years);
    return ok({ yearsToRetirement: years, nominalNestEgg: roundCurrency(nominalNestEgg), realNestEgg: roundCurrency(realNestEgg), annualRetirementIncome: roundCurrency(annualRetirementIncome), inflationAdjustedIncome: roundCurrency(inflationAdjustedIncome) });
  },
};

/* 8. Savings goal projection */
export const savingsGoalTool: ToolDefinition<{
  targetAmount: number; currentSavings: number; monthlyContribution: number; annualReturnPct: number; targetYears: number;
}, { projectedValue: number; surplus: number; shortfall: number; requiredMonthlyContribution: number; onTrack: boolean }> = {
  name: "savings-goal-projection",
  description: "Projects whether a savings goal is on track and computes the required monthly contribution to meet it.",
  category: "goal-planning",
  deterministic: true,
  inputSchema: { type: "object", required: ["targetAmount", "currentSavings", "monthlyContribution", "annualReturnPct", "targetYears"], additionalProperties: false,
    properties: { targetAmount: { type: "number", minimum: 0 }, currentSavings: { type: "number", minimum: 0 }, monthlyContribution: { type: "number", minimum: 0 }, annualReturnPct: { type: "number" }, targetYears: { type: "number", minimum: 0 } } },
  outputSchema: { type: "object", required: ["projectedValue", "surplus", "shortfall", "requiredMonthlyContribution", "onTrack"],
    properties: { projectedValue: { type: "number" }, surplus: { type: "number" }, shortfall: { type: "number" }, requiredMonthlyContribution: { type: "number" }, onTrack: { type: "boolean" } } },
  execute({ targetAmount, currentSavings, monthlyContribution, annualReturnPct, targetYears }) {
    const r = aprToPeriodicRate(annualReturnPct, 12);
    const periods = Math.round(targetYears * 12);
    const fvPv = futureValue(currentSavings, r, periods);
    const fvAnnuity = futureValueAnnuity(monthlyContribution, r, periods);
    const projectedValue = fvPv + fvAnnuity;
    const required = requiredPayment(targetAmount, currentSavings, r, periods);
    const diff = projectedValue - targetAmount;
    return ok({ projectedValue: roundCurrency(projectedValue), surplus: roundCurrency(Math.max(0, diff)), shortfall: roundCurrency(Math.max(0, -diff)), requiredMonthlyContribution: roundCurrency(required), onTrack: diff >= 0 });
  },
};

/* 9. Asset allocation recommender */
const ALLOCATION_BY_RISK: Record<string, { stocks: number; bonds: number; cash: number; alternatives: number }> = {
  conservative: { stocks: 30, bonds: 55, cash: 10, alternatives: 5 },
  moderate: { stocks: 60, bonds: 30, cash: 5, alternatives: 5 },
  aggressive: { stocks: 85, bonds: 10, cash: 2, alternatives: 3 },
};
export const allocationTool: ToolDefinition<{
  riskTolerance: "conservative" | "moderate" | "aggressive"; totalInvestable: number;
}, { allocation: { stocks: number; bonds: number; cash: number; alternatives: number }; dollarSplits: Record<string, number>; notes: string }> = {
  name: "asset-allocation-recommender",
  description: "Recommends a stock/bond/cash/alternative allocation based on risk tolerance and investable amount.",
  category: "investing",
  deterministic: true,
  inputSchema: { type: "object", required: ["riskTolerance", "totalInvestable"], additionalProperties: false,
    properties: { riskTolerance: { type: "string", enum: ["conservative", "moderate", "aggressive"] }, totalInvestable: { type: "number", minimum: 0 } } },
  outputSchema: { type: "object", required: ["allocation", "dollarSplits", "notes"],
    properties: { allocation: { type: "object" }, dollarSplits: { type: "object" }, notes: { type: "string" } } },
  execute({ riskTolerance, totalInvestable }) {
    const allocation = ALLOCATION_BY_RISK[riskTolerance];
    const dollarSplits: Record<string, number> = {
      stocks: roundCurrency((allocation.stocks / 100) * totalInvestable),
      bonds: roundCurrency((allocation.bonds / 100) * totalInvestable),
      cash: roundCurrency((allocation.cash / 100) * totalInvestable),
      alternatives: roundCurrency((allocation.alternatives / 100) * totalInvestable),
    };
    return ok({ allocation, dollarSplits, notes: "Generic rule-of-thumb allocation for illustration. Actual allocation should consider time horizon, goals, and tax considerations." });
  },
};

/* 10. Tax estimator (bracket-based) */
export const taxEstimatorTool: ToolDefinition<{
  taxableIncome: number; filingStatus: "single" | "married-jointly" | "married-separately" | "head-of-household"; jurisdiction?: string;
}, { estimatedTax: number; effectiveRate: number; marginalRate: number; takeHome: number; jurisdiction: string }> = {
  name: "tax-estimator",
  description: "Estimates income tax via a pluggable jurisdiction provider (default us-federal) for illustrative planning. Supports us-federal, flat-10, uk-income, and any registered provider; pass a jurisdiction id to switch.",
  category: "retirement-tax",
  deterministic: true,
  inputSchema: { type: "object", required: ["taxableIncome", "filingStatus"], additionalProperties: false,
    properties: { taxableIncome: { type: "number", minimum: 0 }, filingStatus: { type: "string", enum: ["single", "married-jointly", "married-separately", "head-of-household"] }, jurisdiction: { type: "string" } } },
  outputSchema: { type: "object", required: ["estimatedTax", "effectiveRate", "marginalRate", "takeHome", "jurisdiction"],
    properties: { estimatedTax: { type: "number" }, effectiveRate: { type: "number" }, marginalRate: { type: "number" }, takeHome: { type: "number" }, jurisdiction: { type: "string" } } },
  execute({ taxableIncome, filingStatus, jurisdiction }, ctx) {
    // Prefer the runtime-provided pluggable registry; fall back to embedded US logic.
    const registry = ctx?.runtime?.tax;
    if (registry) {
      const prov = registry.get(jurisdiction);
      const r = prov.estimate({ taxableIncome, filingStatus });
      return ok({ estimatedTax: r.estimatedTax, effectiveRate: r.effectiveRate, marginalRate: r.marginalRate, takeHome: r.takeHome, jurisdiction: r.jurisdiction });
    }
    // Standalone fallback (no runtime): embedded US-federal bands.
    const brackets: Record<string, Array<[number, number]>> = {
      single: [[11600, 0.1], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [609350, 0.35], [Infinity, 0.37]],
      "married-jointly": [[23200, 0.1], [94300, 0.12], [201050, 0.22], [383900, 0.24], [487450, 0.32], [731200, 0.35], [Infinity, 0.37]],
      "married-separately": [[11600, 0.1], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [365600, 0.35], [Infinity, 0.37]],
      "head-of-household": [[16550, 0.1], [63100, 0.12], [100500, 0.22], [191950, 0.24], [243700, 0.32], [609350, 0.35], [Infinity, 0.37]],
    };
    const bracket = brackets[filingStatus];
    let tax = 0; let lower = 0; let marginalRate = 0;
    for (const [upper, rate] of bracket) {
      if (taxableIncome > lower) {
        const slice = Math.min(taxableIncome, upper) - lower;
        tax += slice * rate; marginalRate = rate; lower = upper;
      } else break;
    }
    const effectiveRate = taxableIncome > 0 ? (tax / taxableIncome) * 100 : 0;
    return ok({ estimatedTax: roundCurrency(tax), effectiveRate: Math.round(effectiveRate * 100) / 100, marginalRate: Math.round(marginalRate * 100), takeHome: roundCurrency(taxableIncome - tax), jurisdiction: "us-federal" });
  },
};

/* 11. Insurance coverage evaluator */
export const insuranceCoverageTool: ToolDefinition<{
  incomeMultiple: number; annualIncome: number; existingLifeCoverage: number; dependents: number; hasDisability: boolean; hasHealth: boolean;
}, { recommendedLifeCoverage: number; lifeCoverageGap: number; coverageStatus: Array<{ type: string; status: "ok" | "gap" }> }> = {
  name: "insurance-coverage-evaluator",
  description: "Evaluates life, disability, and health insurance coverage against common rules of thumb.",
  category: "insurance-risk",
  deterministic: true,
  inputSchema: { type: "object", required: ["incomeMultiple", "annualIncome", "existingLifeCoverage", "dependents", "hasDisability", "hasHealth"], additionalProperties: false,
    properties: { incomeMultiple: { type: "number", minimum: 1, maximum: 20 }, annualIncome: { type: "number", minimum: 0 }, existingLifeCoverage: { type: "number", minimum: 0 }, dependents: { type: "integer", minimum: 0 }, hasDisability: { type: "boolean" }, hasHealth: { type: "boolean" } } },
  outputSchema: { type: "object", required: ["recommendedLifeCoverage", "lifeCoverageGap", "coverageStatus"],
    properties: { recommendedLifeCoverage: { type: "number" }, lifeCoverageGap: { type: "number" }, coverageStatus: { type: "array" } } },
  execute({ incomeMultiple, annualIncome, existingLifeCoverage, dependents, hasDisability, hasHealth }) {
    const recommended = annualIncome * incomeMultiple;
    const gap = Math.max(0, recommended - existingLifeCoverage);
    const coverageStatus: Array<{ type: string; status: "ok" | "gap" }> = [
      { type: "life", status: existingLifeCoverage >= recommended || dependents === 0 ? "ok" : "gap" },
      { type: "disability", status: hasDisability ? "ok" : "gap" },
      { type: "health", status: hasHealth ? "ok" : "gap" },
    ];
    return ok({ recommendedLifeCoverage: roundCurrency(recommended), lifeCoverageGap: roundCurrency(gap), coverageStatus });
  },
};

/* 12. Budget allocation (50/30/20) */
export const budgetAllocationTool: ToolDefinition<{
  monthlyNetIncome: number; customSplit?: { needs: number; wants: number; savings: number };
}, { needs: number; wants: number; savings: number; splitPct: { needs: number; wants: number; savings: number } }> = {
  name: "budget-allocation",
  description: "Splits net monthly income into needs/wants/savings using the 50/30/20 rule or a custom split.",
  category: "budget-cashflow",
  deterministic: true,
  inputSchema: { type: "object", required: ["monthlyNetIncome"], additionalProperties: false,
    properties: { monthlyNetIncome: { type: "number", minimum: 0 }, customSplit: { type: "object", properties: { needs: { type: "number", minimum: 0, maximum: 100 }, wants: { type: "number", minimum: 0, maximum: 100 }, savings: { type: "number", minimum: 0, maximum: 100 } } } } },
  outputSchema: { type: "object", required: ["needs", "wants", "savings", "splitPct"],
    properties: { needs: { type: "number" }, wants: { type: "number" }, savings: { type: "number" }, splitPct: { type: "object" } } },
  execute({ monthlyNetIncome, customSplit }) {
    let needsPct = 50; let wantsPct = 30; let savingsPct = 20;
    if (customSplit) {
      const sum = (customSplit.needs ?? 0) + (customSplit.wants ?? 0) + (customSplit.savings ?? 0);
      if (sum > 0) { needsPct = customSplit.needs; wantsPct = customSplit.wants; savingsPct = customSplit.savings; }
    }
    return ok({
      needs: roundCurrency((needsPct / 100) * monthlyNetIncome), wants: roundCurrency((wantsPct / 100) * monthlyNetIncome), savings: roundCurrency((savingsPct / 100) * monthlyNetIncome),
      splitPct: { needs: needsPct, wants: wantsPct, savings: savingsPct } });
  },
};

/* 13. Periods-to-payoff (single debt) */
export const payoffTimeTool: ToolDefinition<{
  balance: number; apr: number; monthlyPayment: number;
}, { months: number; years: number; totalInterest: number; totalPaid: number; feasible: boolean }> = {
  name: "payoff-time-estimator",
  description: "Estimates time and total interest to pay off a single balance with a fixed monthly payment.",
  category: "debt-management",
  deterministic: true,
  inputSchema: { type: "object", required: ["balance", "apr", "monthlyPayment"], additionalProperties: false,
    properties: { balance: { type: "number", minimum: 0 }, apr: { type: "number", minimum: 0 }, monthlyPayment: { type: "number", minimum: 0 } } },
  outputSchema: { type: "object", required: ["months", "years", "totalInterest", "totalPaid", "feasible"],
    properties: { months: { type: "number" }, years: { type: "number" }, totalInterest: { type: "number" }, totalPaid: { type: "number" }, feasible: { type: "boolean" } } },
  execute({ balance, apr, monthlyPayment }) {
    const n = periodsToPayoff(balance, apr, monthlyPayment, 12);
    const feasible = Number.isFinite(n);
    const interest = totalInterestPaid(balance, apr, monthlyPayment, 12);
    return ok({
      months: feasible ? n : -1, years: feasible ? Math.round((n / 12) * 100) / 100 : -1,
      totalInterest: feasible ? roundCurrency(interest) : -1, totalPaid: feasible ? roundCurrency(balance + interest) : -1, feasible });
  },
};

export const FINANCIAL_TOOLS: ToolDefinition[] = [
  netWorthTool, cashflowTool, emergencyFundTool, debtPayoffTool, amortizationTool,
  compoundInterestTool, retirementProjectionTool, savingsGoalTool, allocationTool,
  taxEstimatorTool, insuranceCoverageTool, budgetAllocationTool, payoffTimeTool,
];
