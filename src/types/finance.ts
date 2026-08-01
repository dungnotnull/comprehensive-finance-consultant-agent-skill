/**
 * Core financial domain types shared by tools, agents, and the registry.
 *
 * These describe the canonical "client financial profile" the skill reasons
 * over. All numeric monetary values are expressed in the profile's currency
 * as plain numbers (no float coercion pitfalls: values are kept as-is; money
 * arithmetic in tools uses integer cents internally where precision matters).
 */
import { z } from "zod";

export const RiskToleranceSchema = z.enum(["conservative", "moderate", "aggressive"]);
export type RiskTolerance = z.infer<typeof RiskToleranceSchema>;

export const IncomeSourceSchema = z
  .object({
    name: z.string().min(1),
    amount: z.number().nonnegative(),
    frequency: z.enum(["weekly", "biweekly", "monthly", "quarterly", "annually"]),
    taxable: z.boolean().default(true),
  })
  .strict();

export const ExpenseItemSchema = z
  .object({
    name: z.string().min(1),
    amount: z.number().nonnegative(),
    frequency: z.enum(["weekly", "monthly", "quarterly", "annually"]),
    category: z.enum([
      "housing",
      "transportation",
      "food",
      "utilities",
      "insurance",
      "debt",
      "savings",
      "entertainment",
      "healthcare",
      "education",
      "other",
    ]),
    essential: z.boolean().default(true),
  })
  .strict();

export const AssetSchema = z
  .object({
    name: z.string().min(1),
    type: z.enum([
      "cash",
      "checking",
      "savings",
      "investment-brokerage",
      "retirement",
      "real-estate",
      "vehicle",
      "crypto",
      "other",
    ]),
    value: z.number().nonnegative(),
    liquid: z.boolean().default(false),
  })
  .strict();

export const LiabilitySchema = z
  .object({
    name: z.string().min(1),
    type: z.enum(["mortgage", "auto-loan", "student-loan", "credit-card", "personal-loan", "medical", "other"]),
    balance: z.number().nonnegative(),
    apr: z.number().min(0),
    minPayment: z.number().nonnegative(),
    paymentFrequency: z.enum(["weekly", "monthly", "quarterly", "annually"]).default("monthly"),
  })
  .strict();

export const GoalSchema = z
  .object({
    name: z.string().min(1),
    targetAmount: z.number().nonnegative(),
    currentAmount: z.number().nonnegative().default(0),
    targetDate: z.string().min(1),
    priority: z.enum(["low", "medium", "high"]).default("medium"),
  })
  .strict();

export const InsuranceCoverageSchema = z
  .object({
    type: z.enum(["health", "life", "disability", "auto", "home", "renters", "umbrella", "long-term-care"]),
    provider: z.string().optional(),
    annualPremium: z.number().nonnegative().optional(),
    coverageLimit: z.number().nonnegative().optional(),
    deductible: z.number().nonnegative().optional(),
    notes: z.string().optional(),
  })
  .strict();

export const FinancialProfileSchema = z
  .object({
    clientId: z.string().min(1),
    currency: z.string().min(3).max(3).default("USD"),
    age: z.number().int().min(0).max(120).optional(),
    riskTolerance: RiskToleranceSchema.default("moderate"),
    annualIncomeSources: z.array(IncomeSourceSchema).default([]),
    monthlyExpenses: z.array(ExpenseItemSchema).default([]),
    assets: z.array(AssetSchema).default([]),
    liabilities: z.array(LiabilitySchema).default([]),
    goals: z.array(GoalSchema).default([]),
    insurance: z.array(InsuranceCoverageSchema).default([]),
    emergencyFundMonths: z.number().nonnegative().default(0),
    notes: z.string().optional(),
  })
  .strict();

export type FinancialProfile = z.infer<typeof FinancialProfileSchema>;
export type IncomeSource = z.infer<typeof IncomeSourceSchema>;
export type ExpenseItem = z.infer<typeof ExpenseItemSchema>;
export type Asset = z.infer<typeof AssetSchema>;
export type Liability = z.infer<typeof LiabilitySchema>;
export type Goal = z.infer<typeof GoalSchema>;
export type InsuranceCoverage = z.infer<typeof InsuranceCoverageSchema>;

/**
 * Normalize any periodic amount to a monthly equivalent.
 */
export const FREQUENCY_TO_MONTHLY: Record<string, number> = {
  weekly: 4.3333,
  biweekly: 2.1666,
  monthly: 1,
  quarterly: 1 / 3,
  annually: 1 / 12,
};

export function toMonthly(amount: number, frequency: string): number {
  const factor = FREQUENCY_TO_MONTHLY[frequency] ?? 1;
  return amount * factor;
}
