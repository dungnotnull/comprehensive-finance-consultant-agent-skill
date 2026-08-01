/**
 * Compact, deterministic financial-profile summarizer.
 *
 * Produces a token-efficient textual snapshot of a client's profile that is
 * injected into advisor system prompts. Keeping this deterministic (no LLM)
 * ensures every advisor reasons over an identical, validated baseline.
 */
import type { FinancialProfile } from "../types/finance.js";
import { toMonthly } from "../types/finance.js";
import { roundCurrency } from "../tools/financial/formulas.js";

export function summarizeProfile(profile: FinancialProfile): string {
  const monthlyIncome = profile.annualIncomeSources.reduce((a, s) => a + toMonthly(s.amount, s.frequency), 0);
  const monthlyExpenses = profile.monthlyExpenses.reduce((a, e) => a + toMonthly(e.amount, e.frequency), 0);
  const totalAssets = profile.assets.reduce((a, x) => a + x.value, 0);
  const totalLiabilities = profile.liabilities.reduce((a, x) => a + x.balance, 0);
  const netWorth = totalAssets - totalLiabilities;
  const netCashflow = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? Math.round((netCashflow / monthlyIncome) * 1000) / 10 : 0;
  const liquidAssets = profile.assets.filter((a) => a.liquid).reduce((a, x) => a + x.value, 0);
  const debtToAssetRatio = totalAssets > 0 ? Math.round((totalLiabilities / totalAssets) * 1000) / 10 : 0;

  const lines: string[] = [];
  lines.push(`Client ID: ${profile.clientId}`);
  lines.push(`Currency: ${profile.currency}`);
  if (profile.age !== undefined) lines.push(`Age: ${profile.age}`);
  lines.push(`Risk tolerance: ${profile.riskTolerance}`);
  lines.push(`Monthly income: ${roundCurrency(monthlyIncome)}`);
  lines.push(`Monthly expenses: ${roundCurrency(monthlyExpenses)}`);
  lines.push(`Monthly net cash flow: ${roundCurrency(netCashflow)} (savings rate ${savingsRate}%)`);
  lines.push(`Total assets: ${roundCurrency(totalAssets)} (liquid: ${roundCurrency(liquidAssets)})`);
  lines.push(`Total liabilities: ${roundCurrency(totalLiabilities)}`);
  lines.push(`Net worth: ${roundCurrency(netWorth)}`);
  lines.push(`Debt-to-asset ratio: ${debtToAssetRatio}%`);
  lines.push(`Emergency fund: ${profile.emergencyFundMonths} months reported`);

  if (profile.annualIncomeSources.length > 0) {
    lines.push("Income sources:");
    for (const s of profile.annualIncomeSources) {
      lines.push(`  - ${s.name}: ${roundCurrency(s.amount)} ${s.frequency}${s.taxable ? " (taxable)" : ""}`);
    }
  }
  if (profile.monthlyExpenses.length > 0) {
    lines.push("Expenses:");
    for (const e of profile.monthlyExpenses) {
      lines.push(`  - ${e.name} [${e.category}]${e.essential ? "" : " (discretionary)"}: ${roundCurrency(e.amount)} ${e.frequency}`);
    }
  }
  if (profile.liabilities.length > 0) {
    lines.push("Liabilities:");
    for (const l of profile.liabilities) {
      lines.push(`  - ${l.name} [${l.type}]: balance ${roundCurrency(l.balance)} @ ${l.apr}% APR, min payment ${roundCurrency(l.minPayment)}`);
    }
  }
  if (profile.assets.length > 0) {
    lines.push("Assets:");
    for (const a of profile.assets) {
      lines.push(`  - ${a.name} [${a.type}]: ${roundCurrency(a.value)}${a.liquid ? " (liquid)" : ""}`);
    }
  }
  if (profile.goals.length > 0) {
    lines.push("Goals:");
    for (const g of profile.goals) {
      lines.push(`  - ${g.name}: target ${roundCurrency(g.targetAmount)} by ${g.targetDate}, saved ${roundCurrency(g.currentAmount)} (${g.priority})`);
    }
  }
  if (profile.insurance.length > 0) {
    lines.push("Insurance:");
    for (const i of profile.insurance) {
      lines.push(`  - ${i.type}${i.coverageLimit !== undefined ? ` (limit ${roundCurrency(i.coverageLimit)})` : ""}`);
    }
  }
  if (profile.notes) lines.push(`Notes: ${profile.notes}`);

  return lines.join("\n");
}
