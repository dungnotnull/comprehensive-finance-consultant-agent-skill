/**
 * Pluggable tax-jurisdiction provider contracts.
 *
 * Tax estimation is intentionally pluggable: the default US-federal provider is
 * illustrative, and additional jurisdictions can be registered without code
 * changes to consumers. All providers return a normalized {@link TaxEstimate}.
 */
import { z } from "zod";

export const FilingStatusSchema = z.enum([
  "single",
  "married-jointly",
  "married-separately",
  "head-of-household",
  "individual",
]);
export type FilingStatus = z.infer<typeof FilingStatusSchema>;

export interface TaxInput {
  taxableIncome: number;
  filingStatus: FilingStatus;
}

export interface TaxEstimate {
  jurisdiction: string;
  estimatedTax: number;
  effectiveRate: number;
  marginalRate: number;
  takeHome: number;
  /** Bands applied, for transparency. */
  bands?: Array<{ from: number; to: number; rate: number; tax: number }>;
  notes?: string;
}

export interface TaxProvider {
  readonly id: string;
  readonly label: string;
  estimate(input: TaxInput): TaxEstimate;
}

/** A registry of tax providers keyed by jurisdiction id. */
export class TaxProviderRegistry {
  private readonly providers = new Map<string, TaxProvider>();
  private defaultId: string;

  constructor(defaultId = "us-federal") {
    this.defaultId = defaultId;
  }

  register(provider: TaxProvider): void {
    if (this.providers.has(provider.id)) {
      throw new Error(`Tax provider already registered: ${provider.id}`);
    }
    this.providers.set(provider.id, provider);
  }

  has(id: string): boolean {
    return this.providers.has(id);
  }

  get(id?: string): TaxProvider {
    const target = id ?? this.defaultId;
    const p = this.providers.get(target);
    if (!p) throw new Error(`Unknown tax jurisdiction: ${target}`);
    return p;
  }

  list(): TaxProvider[] {
    return [...this.providers.values()];
  }

  setDefault(id: string): void {
    if (!this.providers.has(id)) throw new Error(`Unknown tax jurisdiction: ${id}`);
    this.defaultId = id;
  }

  get defaultJurisdiction(): string {
    return this.defaultId;
  }
}

function round(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Apply a progressive band table to taxable income. */
export function applyBands(
  taxableIncome: number,
  bands: Array<[number, number]>,
): { tax: number; marginalRate: number; detail: Array<{ from: number; to: number; rate: number; tax: number }> } {
  let tax = 0;
  let lower = 0;
  let marginalRate = 0;
  const detail: Array<{ from: number; to: number; rate: number; tax: number }> = [];
  for (const [upper, rate] of bands) {
    if (taxableIncome > lower) {
      const to = Math.min(taxableIncome, upper);
      const slice = to - lower;
      const bandTax = slice * rate;
      tax += bandTax;
      marginalRate = rate;
      detail.push({ from: lower, to, rate, tax: round(bandTax) });
      lower = upper;
    } else break;
  }
  return { tax: round(tax), marginalRate: Math.round(marginalRate * 100), detail };
}
