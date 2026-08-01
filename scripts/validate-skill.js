/**
 * Skill self-validation script.
 *
 * Performs static, dependency-free assertions against the assembled skill:
 *  1. Registry consistency (agents, tools, categories).
 *  2. Deterministic financial math tools (spot-check a few calculators).
 *  3. LLM success path with an injected mock transport (router + advisors parse).
 *  4. Graceful fallback path with no LLM (still produces a valid consultation).
 *  5. Output schema validation against the Zod consultation schema.
 *
 * Exits non-zero on any assertion failure. Designed for CI.
 * Usage: node scripts/validate-skill.js
 */
import { buildSkill } from "../dist/registry/index.js";
import { FinancialProfileSchema, FinanceConsultationSchema } from "../dist/types/index.js";

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL: " + msg);
    failures++;
  } else {
    console.log("ok  - " + msg);
  }
}

const profile = {
  clientId: "validate-001",
  currency: "USD",
  age: 40,
  riskTolerance: "moderate",
  annualIncomeSources: [{ name: "Salary", amount: 90000, frequency: "annually", taxable: true }],
  monthlyExpenses: [
    { name: "Rent", amount: 1600, frequency: "monthly", category: "housing", essential: true },
    { name: "Food", amount: 500, frequency: "monthly", category: "food", essential: true },
  ],
  assets: [
    { name: "Savings", type: "savings", value: 12000, liquid: true },
    { name: "Brokerage", type: "investment-brokerage", value: 30000, liquid: false },
    { name: "401k", type: "retirement", value: 50000, liquid: false },
  ],
  liabilities: [
    { name: "CC", type: "credit-card", balance: 5000, apr: 20, minPayment: 150, paymentFrequency: "monthly" },
    { name: "Auto", type: "auto-loan", balance: 12000, apr: 5, minPayment: 400, paymentFrequency: "monthly" },
  ],
  goals: [{ name: "Emergency", targetAmount: 18000, currentAmount: 12000, targetDate: "2027-01-01", priority: "high" }],
  insurance: [{ type: "health" }],
  emergencyFundMonths: 3,
};

// Validate profile parses.
const profileParsed = FinancialProfileSchema.safeParse(profile);
assert(profileParsed.success, "sample profile is schema-valid");

// 1. Registry consistency.
const fallbackSkill = buildSkill();
const describe = fallbackSkill.agents.describe();
assert(describe.advisors.length === 6, "registry has 6 advisors");
assert(describe.orchestrator === "orchestrator", "orchestrator registered");
const regProblems = fallbackSkill.agents.validate();
assert(regProblems.length === 0, "registry self-check clean");
assert(fallbackSkill.tools.list().length === 13, "13 tools registered");

// 2. Tool spot-checks (deterministic).
const toolCtx = { runtime: fallbackSkill.runtime, profile, correlationId: "t1" };
const ef = await fallbackSkill.tools.execute("emergency-fund-calculator", { monthlyExpenses: 2100, liquidSavings: 12000, targetMonths: 6 }, toolCtx);
assert(ef.ok && ef.value.shortfall > 0 && ef.value.status === "partial", "emergency fund tool computes shortfall");
const comp = await fallbackSkill.tools.execute("compound-interest-calculator", { presentValue: 1000, periodicContribution: 100, annualReturnPct: 7, years: 10, contributionFrequency: "monthly" }, toolCtx);
assert(comp.ok && comp.value.futureValue > 1000, "compound interest tool projects growth");
const tax = await fallbackSkill.tools.execute("tax-estimator", { taxableIncome: 90000, filingStatus: "single" }, toolCtx);
assert(tax.ok && tax.value.marginalRate === 22, "tax estimator marginal rate for 90k single is 22");

// 3. LLM success path with mock transport.
const advisorResponse = {
  summary: "Mock advisor summary.",
  findings: ["Finding one.", "Finding two."],
  recommendations: [
    { title: "Rec A", rationale: "Because.", action: "Do X.", priority: "high", references: ["references/x.md"] },
    { title: "Rec B", rationale: "Because.", action: "Do Y.", priority: "medium" },
  ],
  confidence: 0.85,
};
const mockTransport = {
  async complete(endpoint, request) {
    const isRouter = request.messages.some((m) => m.content.includes("Available advisor categories"));
    if (isRouter) {
      return {
        content: JSON.stringify({ advisors: ["debt-management", "goal-planning"], rationale: "mock", confidence: 0.9 }),
        finishReason: "stop",
        usage: { promptTokens: 50, completionTokens: 50, totalTokens: 100 },
        endpoint: endpoint.name,
        model: "mock-model",
      };
    }
    return {
      content: JSON.stringify(advisorResponse),
      finishReason: "stop",
      usage: { promptTokens: 100, completionTokens: 100, totalTokens: 200 },
      endpoint: endpoint.name,
      model: "mock-model",
    };
  },
};

const mockSkill = buildSkill({ llmTransport: mockTransport });
const mockResult = await mockSkill.consult({ query: "Review my debt and goals.", profile });
assert(mockResult.advisorOutputs.length === 2, "mock router selected 2 advisors");
assert(mockResult.advisorOutputs.every((o) => !o.fallbackUsed), "no fallback used on mock LLM path");
assert(mockResult.advisorOutputs.some((o) => o.recommendations.length === 2), "mock advisor parsed 2 recommendations");
assert(mockResult.advisorOutputs[0].confidence === 0.85, "mock advisor confidence propagated");
const consultationValid = FinanceConsultationSchema.safeParse(mockResult);
assert(consultationValid.success, "mock consultation is schema-valid");

// 4. Fallback path (no LLM) still produces valid output. Use an always-failing
// transport so the test is deterministic and fully offline (simulates LLM down).
const alwaysFail = { async complete() { throw new Error("LLM offline (test)"); } };
const fbSkill = buildSkill({ llmTransport: alwaysFail });
const fbResult = await fbSkill.consult({ query: "Full review please.", profile, focusAreas: ["budget-cashflow", "debt-management", "investing", "retirement-tax", "insurance-risk", "goal-planning"] });
assert(fbResult.advisorOutputs.length === 6, "fallback ran all 6 advisors");
assert(fbResult.advisorOutputs.every((o) => o.fallbackUsed), "all fallback outputs flagged");
const fbValid = FinanceConsultationSchema.safeParse(fbResult);
assert(fbValid.success, "fallback consultation is schema-valid");

// 5. Tool input validation rejects bad input.
const bad = await fallbackSkill.tools.execute("emergency-fund-calculator", { monthlyExpenses: -5, liquidSavings: 100, targetMonths: 6 }, toolCtx);
assert(!bad.ok, "negative input rejected by schema");

// 6. Research grounding: fallback consultations carry real citations.
assert(fbResult.citations.length > 0, "fallback consultation aggregates research citations");
const knownKeys = ["shefrin-thaler-mental-accounting","carroll-buffer-stock","markowitz-mpt","bengen-4pct-rule"];
const fbKeys = fbResult.citations.map((c) => c.key);
assert(knownKeys.some((k) => fbKeys.includes(k)), "aggregated citations include known research keys");
assert(fbResult.advisorOutputs.every((o) => Array.isArray(o.citations)), "every advisor output has a citations array");
assert(fbResult.disclaimers.some((d) => d.includes("research")), "disclaimers reference research grounding");

// 7. Engine-level profile validation rejects malformed profiles.
let profileError = null;
try { await fallbackSkill.consult({ query: "x", profile: { clientId: "bad", currency: "US", riskTolerance: "not-a-real-tolerance" } }); }
catch (e) { profileError = e; }
assert(Boolean(profileError), "malformed profile rejected at engine boundary");

if (failures > 0) {
  console.error(`\n${failures} assertion(s) failed.`);
  process.exit(1);
}
console.log("\nAll validation assertions passed.");
