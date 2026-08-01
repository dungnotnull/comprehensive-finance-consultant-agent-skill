/**
 * UK income tax provider (illustrative England bands, excluding NICs and allowances).
 *
 * Bands are illustrative and rounded for demonstration of jurisdiction
 * pluggability. Not tax advice; verify against HMRC sources.
 */
import type { TaxProvider, TaxInput, TaxEstimate } from "../types.js";
import { applyBands } from "../types.js";

const PERSONAL_ALLOWANCE = 12570;
const ADDITIONAL_THRESHOLD = 125140;

const BASIC = 37700; // basic-rate band ceiling above allowance
const HIGHER = 99740; // higher-rate band ceiling above allowance

const BANDS: Array<[number, number]> = [
  [PERSONAL_ALLOWANCE, 0], // personal allowance
  [PERSONAL_ALLOWANCE + BASIC, 0.2],
  [PERSONAL_ALLOWANCE + HIGHER, 0.4],
  [Infinity, 0.45],
];

export const ukIncomeTaxProvider: TaxProvider = {
  id: "uk-income",
  label: "UK Income Tax (illustrative)",
  estimate({ taxableIncome }: TaxInput): TaxEstimate {
    let bands = BANDS;
    // Personal allowance tapers above 100k.
    if (taxableIncome > 100000) {
      const reduction = Math.min(PERSONAL_ALLOWANCE, Math.floor((taxableIncome - 100000) / 2));
      const pa = PERSONAL_ALLOWANCE - reduction;
      bands = [[pa, 0], [pa + BASIC, 0.2], [pa + HIGHER, 0.4], [Infinity, 0.45]];
    }
    const { tax, marginalRate, detail } = applyBands(taxableIncome, bands);
    const effectiveRate = taxableIncome > 0 ? (tax / taxableIncome) * 100 : 0;
    return {
      jurisdiction: "uk-income",
      estimatedTax: tax,
      effectiveRate: Math.round(effectiveRate * 100) / 100,
      marginalRate,
      takeHome: Math.round((taxableIncome - tax) * 100) / 100,
      bands: detail,
      notes: `Illustrative England bands; excludes NICs, Scottish/Welsh rates, and most allowances. Allowance taper applied above 100,000. Not tax advice. (Additional threshold reference: ${ADDITIONAL_THRESHOLD}.)`,
    };
  },
};
