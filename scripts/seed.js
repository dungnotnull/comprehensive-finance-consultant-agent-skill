/**
 * Database/sample seeding: writes a set of sample client financial profiles to
 * assets/seed/profiles.json so downstream demos, tests, or ingestion pipelines
 * have canonical fixtures. Pure data, no network.
 * Usage: node scripts/seed.js [--out <path>]
 */
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const outArgIdx = process.argv.indexOf("--out");
const outPath = outArgIdx > -1 ? process.argv[outArgIdx + 1] : join(root, "assets", "seed", "profiles.json");

const profiles = [
  {
    clientId: "sample-001",
    currency: "USD",
    age: 34,
    riskTolerance: "moderate",
    annualIncomeSources: [
      { name: "Salary", amount: 96000, frequency: "annually", taxable: true },
      { name: "Side gig", amount: 6000, frequency: "annually", taxable: true },
    ],
    monthlyExpenses: [
      { name: "Rent", amount: 1800, frequency: "monthly", category: "housing", essential: true },
      { name: "Groceries", amount: 600, frequency: "monthly", category: "food", essential: true },
      { name: "Car payment", amount: 420, frequency: "monthly", category: "debt", essential: true },
      { name: "Utilities", amount: 250, frequency: "monthly", category: "utilities", essential: true },
      { name: "Dining out", amount: 350, frequency: "monthly", category: "entertainment", essential: false },
      { name: "Subscriptions", amount: 90, frequency: "monthly", category: "entertainment", essential: false },
    ],
    assets: [
      { name: "Checking", type: "checking", value: 4000, liquid: true },
      { name: "Savings", type: "savings", value: 9000, liquid: true },
      { name: "Brokerage", type: "investment-brokerage", value: 22000, liquid: false },
      { name: "401k", type: "retirement", value: 38000, liquid: false },
    ],
    liabilities: [
      { name: "Credit card", type: "credit-card", balance: 6500, apr: 22.9, minPayment: 160, paymentFrequency: "monthly" },
      { name: "Auto loan", type: "auto-loan", balance: 14000, apr: 6.5, minPayment: 420, paymentFrequency: "monthly" },
      { name: "Student loan", type: "student-loan", balance: 18000, apr: 4.5, minPayment: 250, paymentFrequency: "monthly" },
    ],
    goals: [
      { name: "House down payment", targetAmount: 60000, currentAmount: 9000, targetDate: "2029-01-01", priority: "high" },
      { name: "Vacation", targetAmount: 4000, currentAmount: 500, targetDate: "2027-06-01", priority: "low" },
    ],
    insurance: [{ type: "health", annualPremium: 2400, deductible: 1500 }],
    emergencyFundMonths: 2,
    notes: "Wants to buy a house in ~3 years; worried about credit card debt.",
  },
  {
    clientId: "sample-002",
    currency: "USD",
    age: 52,
    riskTolerance: "conservative",
    annualIncomeSources: [{ name: "Salary", amount: 130000, frequency: "annually", taxable: true }],
    monthlyExpenses: [
      { name: "Mortgage", amount: 2100, frequency: "monthly", category: "housing", essential: true },
      { name: "Groceries", amount: 800, frequency: "monthly", category: "food", essential: true },
      { name: "Insurance", amount: 300, frequency: "monthly", category: "insurance", essential: true },
    ],
    assets: [
      { name: "Savings", type: "savings", value: 45000, liquid: true },
      { name: "Retirement", type: "retirement", value: 320000, liquid: false },
      { name: "Home", type: "real-estate", value: 420000, liquid: false },
    ],
    liabilities: [{ name: "Mortgage", type: "mortgage", balance: 180000, apr: 4.0, minPayment: 2100, paymentFrequency: "monthly" }],
    goals: [{ name: "Retirement", targetAmount: 1000000, currentAmount: 320000, targetDate: "2039-01-01", priority: "high" }],
    insurance: [{ type: "life", coverageLimit: 250000 }, { type: "health" }, { type: "disability" }],
    emergencyFundMonths: 8,
    notes: "On track for retirement; evaluating whether to pay off mortgage early.",
  },
  {
    clientId: "sample-003",
    currency: "USD",
    age: 27,
    riskTolerance: "aggressive",
    annualIncomeSources: [{ name: "Salary", amount: 72000, frequency: "annually", taxable: true }],
    monthlyExpenses: [
      { name: "Rent", amount: 1400, frequency: "monthly", category: "housing", essential: true },
      { name: "Food", amount: 500, frequency: "monthly", category: "food", essential: true },
      { name: "Transportation", amount: 300, frequency: "monthly", category: "transportation", essential: true },
    ],
    assets: [
      { name: "Checking", type: "checking", value: 2000, liquid: true },
      { name: "Brokerage", type: "investment-brokerage", value: 15000, liquid: false },
      { name: "Roth IRA", type: "retirement", value: 12000, liquid: false },
    ],
    liabilities: [{ name: "Student loan", type: "student-loan", balance: 22000, apr: 5.5, minPayment: 280, paymentFrequency: "monthly" }],
    goals: [{ name: "Emergency fund", targetAmount: 12000, currentAmount: 2000, targetDate: "2027-01-01", priority: "high" }],
    insurance: [{ type: "health" }],
    emergencyFundMonths: 1,
    notes: "Early career; wants to optimize investing while paying down student debt.",
  },
];

const dir = join(root, "assets", "seed");
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), profiles }, null, 2), "utf8");
console.log(`Seeded ${profiles.length} profiles -> ${outPath}`);
