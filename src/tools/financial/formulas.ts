/**
 * Pure financial math helpers. All functions are side-effect free and
 * deterministic so they can be unit-tested in isolation and cached by the tool
 * registry. Monetary inputs are numbers; arithmetic is performed with care to
 * avoid classic floating-point traps by rounding to the cent on output only.
 */

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Convert a nominal annual percentage rate (APR) to a periodic rate. */
export function aprToPeriodicRate(apr: number, periodsPerYear: number): number {
  return apr / 100 / periodsPerYear;
}

/** Future value of a present sum under compound interest. FV = PV * (1 + r)^n */
export function futureValue(presentValue: number, periodicRate: number, periods: number): number {
  return presentValue * Math.pow(1 + periodicRate, periods);
}

/** Future value of a series of equal periodic contributions (ordinary annuity). */
export function futureValueAnnuity(payment: number, periodicRate: number, periods: number): number {
  if (periodicRate === 0) return payment * periods;
  return payment * ((Math.pow(1 + periodicRate, periods) - 1) / periodicRate);
}

/** Fixed payment for an amortizing loan (mortgage / auto / personal). */
export function amortizingPayment(principal: number, periodicRate: number, periods: number): number {
  if (periodicRate === 0) return principal / periods;
  const factor = Math.pow(1 + periodicRate, periods);
  return (principal * (periodicRate * factor)) / (factor - 1);
}

export interface AmortizationRow {
  period: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

/** Build a full amortization schedule for a fixed-rate loan. */
export function amortizationSchedule(
  principal: number,
  apr: number,
  periods: number,
  periodsPerYear: number,
): AmortizationRow[] {
  const r = aprToPeriodicRate(apr, periodsPerYear);
  const payment = amortizingPayment(principal, r, periods);
  const rows: AmortizationRow[] = [];
  let balance = principal;
  for (let i = 1; i <= periods; i++) {
    const interest = balance * r;
    const principalPart = payment - interest;
    balance = Math.max(0, balance - principalPart);
    rows.push({
      period: i,
      payment: roundCurrency(payment),
      interest: roundCurrency(interest),
      principal: roundCurrency(principalPart),
      balance: roundCurrency(balance),
    });
  }
  return rows;
}

/** Number of periods to pay off a balance given a fixed payment. Infinity when payment <= interest. */
export function periodsToPayoff(balance: number, apr: number, payment: number, periodsPerYear: number): number {
  const r = aprToPeriodicRate(apr, periodsPerYear);
  if (payment <= balance * r) return Number.POSITIVE_INFINITY;
  const n = -Math.log(1 - (balance * r) / payment) / Math.log(1 + r);
  return Math.ceil(n);
}

/** Total interest paid when a balance is amortized with a fixed payment. */
export function totalInterestPaid(balance: number, apr: number, payment: number, periodsPerYear: number): number {
  const n = periodsToPayoff(balance, apr, payment, periodsPerYear);
  if (!Number.isFinite(n)) return Number.POSITIVE_INFINITY;
  return Math.max(0, payment * n - balance);
}

/** Real (inflation-adjusted) return given nominal annual return and inflation. */
export function realReturn(nominalReturn: number, inflationRate: number): number {
  return ((1 + nominalReturn / 100) / (1 + inflationRate / 100) - 1) * 100;
}

/** Compound annual growth rate (CAGR). */
export function cagr(beginValue: number, endValue: number, years: number): number {
  if (beginValue <= 0 || years <= 0) return 0;
  return (Math.pow(endValue / beginValue, 1 / years) - 1) * 100;
}

/** Present value of a future sum discounted at `discountRate` (annual, %). */
export function presentValue(future: number, discountRate: number, years: number): number {
  return future / Math.pow(1 + discountRate / 100, years);
}

/** Required periodic contribution to reach a target future value. */
export function requiredPayment(target: number, presentValueOfExisting: number, periodicRate: number, periods: number): number {
  const fvOfExisting = futureValue(presentValueOfExisting, periodicRate, periods);
  const shortfall = Math.max(0, target - fvOfExisting);
  if (periodicRate === 0) return shortfall / periods;
  return (shortfall * periodicRate) / (Math.pow(1 + periodicRate, periods) - 1);
}

export const PERIODS_PER_YEAR: Record<string, number> = {
  weekly: 52,
  biweekly: 26,
  monthly: 12,
  quarterly: 4,
  annually: 1,
};
