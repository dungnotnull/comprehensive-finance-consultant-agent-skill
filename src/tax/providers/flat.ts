/**
 * Flat-rate tax provider. Useful for jurisdictions with flat income taxes or as
 * a transparent, predictable baseline for what-if analysis.
 */
import type { TaxProvider, TaxInput, TaxEstimate } from "../types.js";

export function createFlatTaxProvider(id: string, label: string, rate: number): TaxProvider {
  return {
    id,
    label,
    estimate({ taxableIncome }: TaxInput): TaxEstimate {
      const tax = Math.max(0, taxableIncome) * rate;
      const effectiveRate = taxableIncome > 0 ? rate * 100 : 0;
      return {
        jurisdiction: id,
        estimatedTax: Math.round(tax * 100) / 100,
        effectiveRate: Math.round(effectiveRate * 100) / 100,
        marginalRate: Math.round(rate * 100),
        takeHome: Math.round((taxableIncome - tax) * 100) / 100,
        bands: [{ from: 0, to: taxableIncome, rate, tax: Math.round(tax * 100) / 100 }],
        notes: `Flat ${Math.round(rate * 100)}% rate applied to taxable income. Illustrative only.`,
      };
    },
  };
}

/** A sample flat-10% provider demonstrating pluggability. */
export const flatTenTaxProvider = createFlatTaxProvider("flat-10", "Flat 10% (illustrative)", 0.1);
