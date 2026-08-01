/**
 * US federal income tax provider (illustrative, 2024-like brackets).
 *
 * Extracted from the legacy tax-estimator tool so the tool can delegate to a
 * pluggable provider. Brackets are simplified and rounded; not legal tax advice.
 */
import type { TaxProvider, TaxInput, TaxEstimate, FilingStatus } from "../types.js";
import { applyBands } from "../types.js";

const BRACKETS: Record<FilingStatus, Array<[number, number]>> = {
  single: [[11600, 0.1], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [609350, 0.35], [Infinity, 0.37]],
  "married-jointly": [[23200, 0.1], [94300, 0.12], [201050, 0.22], [383900, 0.24], [487450, 0.32], [731200, 0.35], [Infinity, 0.37]],
  "married-separately": [[11600, 0.1], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [365600, 0.35], [Infinity, 0.37]],
  "head-of-household": [[16550, 0.1], [63100, 0.12], [100500, 0.22], [191950, 0.24], [243700, 0.32], [609350, 0.35], [Infinity, 0.37]],
  individual: [[11600, 0.1], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [609350, 0.35], [Infinity, 0.37]],
};

export const usFederalTaxProvider: TaxProvider = {
  id: "us-federal",
  label: "US Federal (illustrative)",
  estimate({ taxableIncome, filingStatus }: TaxInput): TaxEstimate {
    const bands = BRACKETS[filingStatus] ?? BRACKETS.individual;
    const { tax, marginalRate, detail } = applyBands(taxableIncome, bands);
    const effectiveRate = taxableIncome > 0 ? (tax / taxableIncome) * 100 : 0;
    return {
      jurisdiction: "us-federal",
      estimatedTax: tax,
      effectiveRate: Math.round(effectiveRate * 100) / 100,
      marginalRate,
      takeHome: Math.round((taxableIncome - tax) * 100) / 100,
      bands: detail,
      notes: "Illustrative simplified US federal brackets; excludes deductions, credits, FICA, and state tax. Not tax advice.",
    };
  },
};
