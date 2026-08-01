/**
 * Dependency-free unit tests for the pure financial math library.
 * Run via: node tests/formulas.test.mjs  (and via `npm test`).
 * Exits non-zero on any failure. No external test framework required.
 */
import {
  roundCurrency,
  aprToPeriodicRate,
  futureValue,
  futureValueAnnuity,
  amortizingPayment,
  amortizationSchedule,
  periodsToPayoff,
  totalInterestPaid,
  requiredPayment,
  cagr,
  presentValue,
  realReturn,
} from "../dist/tools/financial/formulas.js";

let pass = 0;
let fail = 0;
function eq(actual, expected, msg, eps = 0.01) {
  const ok = Math.abs(actual - expected) <= eps;
  if (ok) { pass++; } else { fail++; console.error(`FAIL: ${msg} (expected ${expected}, got ${actual})`); }
}
function ok1(cond, msg) { if (cond) pass++; else { fail++; console.error("FAIL: " + msg); } }

// roundCurrency
eq(roundCurrency(1.005), 1.01, "roundCurrency half-up to cent", 0.001);
eq(roundCurrency(NaN), 0, "roundCurrency NaN -> 0", 0);

// aprToPeriodicRate
eq(aprToPeriodicRate(12, 12), 0.01, "12% APR monthly -> 1% periodic", 0.0001);
eq(aprToPeriodicRate(0, 12), 0, "0% APR -> 0", 0);

// futureValue
eq(futureValue(1000, 0.1, 2), 1210, "FV of 1000 at 10% over 2 periods", 0.01);
eq(futureValue(1000, 0, 5), 1000, "FV at 0% equals present value", 0);

// futureValueAnnuity
eq(futureValueAnnuity(100, 0.01, 12), 1268.25, "FV annuity 100/mo @1% x12", 0.05);
eq(futureValueAnnuity(100, 0, 12), 1200, "FV annuity at 0% = payment*periods", 0);

// amortizingPayment (mortgage: 200k, 6%, 30y monthly)
eq(amortizingPayment(200000, 0.005, 360), 1199.10, "mortgage payment 200k@6%/30y", 0.05);
eq(amortizingPayment(1000, 0, 10), 100, "0% amortizing = principal/periods", 0);

// amortizationSchedule
const sched = amortizationSchedule(1000, 12, 12, 12);
ok1(sched.length === 12, "amortization schedule has 12 rows");
ok1(sched[11].balance === 0, "amortization balance fully repaid at end");
ok1(sched[0].interest > sched[11].interest, "early interest exceeds late interest (front-loaded)");

// periodsToPayoff
eq(periodsToPayoff(1000, 12, 100, 12), 11, "payoff months (ceil) for 1000@12% paying 100/mo", 0);
ok1(periodsToPayoff(1000, 24, 10, 12) === Infinity, "payoff infinite when payment below interest");

// totalInterestPaid
ok1(totalInterestPaid(1000, 12, 100, 12) > 80 && totalInterestPaid(1000, 12, 100, 12) <= 100, "total interest in plausible range");

// requiredPayment (reach target 10000 with 0 existing, 0% over 12 periods)
eq(requiredPayment(10000, 0, 0, 12), 833.33, "required payment at 0% = target/periods", 0.05);

// cagr
eq(cagr(1000, 2000, 10), 7.18, "CAGR 1000->2000 over 10y", 0.05);
eq(cagr(0, 2000, 10), 0, "CAGR with 0 base -> 0", 0);

// presentValue
eq(presentValue(1100, 10, 1), 1000, "PV of 1100 discounted 10% 1y", 0.01);

// realReturn
eq(realReturn(7, 3), 3.88, "real return 7% nominal, 3% inflation", 0.01);

console.log(`\nFormulas: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
console.log("All formula tests passed.");
