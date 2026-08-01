/**
 * End-to-end demonstration of the Finance Consultant Skill.
 *
 * Runs a full consultation with a sample client profile. Works with no API key:
 * when the LLM provider is unreachable, every advisor and the router fall back
 * to deterministic, rule-based synthesis, so the pipeline still produces a
 * complete, schema-valid consultation. Set OPENAI_API_KEY to enable live LLM
 * reasoning instead of fallbacks.
 *
 * Usage: node scripts/demo.js
 */
import { buildSkill } from "../dist/registry/index.js";

const sampleProfile = {
  clientId: "demo-001",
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
  insurance: [
    { type: "health", annualPremium: 2400, coverageLimit: 0, deductible: 1500 },
  ],
  emergencyFundMonths: 2,
  notes: "Wants to buy a house in ~3 years and is worried about credit card debt.",
};

const hasKey = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "replace-me");
const skill = hasKey ? buildSkill() : buildSkill({ llmTransport: { async complete() { throw new Error("No OPENAI_API_KEY set: using deterministic fallback."); } } });
const request = {
  query: "Help me balance paying off credit card debt, saving for a house down payment, and investing for retirement.",
  profile: sampleProfile,
};

try {
  const consultation = await skill.consult(request);
  console.log(JSON.stringify(consultation, null, 2));
  console.log("\n--- SUMMARY ---");
  console.log(consultation.headlineSummary);
  console.log(`Advisors consulted: ${consultation.advisorOutputs.length}`);
  console.log(`Fallback used by: ${consultation.advisorOutputs.filter((a) => a.fallbackUsed).map((a) => a.advisorId).join(", ") || "none"}`);
  console.log(`Prioritized recommendations: ${consultation.prioritizedRecommendations.length}`);
} catch (e) {
  console.error("Demo failed:", e);
  process.exit(1);
}
