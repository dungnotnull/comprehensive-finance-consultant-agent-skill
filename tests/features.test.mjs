/**
 * Dependency-free tests for the v1.2 upgrade features: RAG retrieval, pluggable
 * tax providers, and session persistence (memory + filesystem) + engine resume.
 * Run via: node tests/features.test.mjs  (and via `npm test`).
 */
import { LocalMarkdownRagProvider, NoopRagProvider } from "../dist/rag/local-markdown.js";
import { buildDefaultTaxRegistry, createFlatTaxProvider } from "../dist/tax/index.js";
import { MemorySessionStore } from "../dist/persistence/memory-store.js";
import { FileSystemSessionStore } from "../dist/persistence/filesystem-store.js";
import { buildSkill } from "../dist/registry/index.js";
import { rmSync, existsSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
function assert(cond, msg) { if (cond) { pass++; } else { fail++; console.error("FAIL: " + msg); } }
function near(a, b, msg, eps = 0.5) { assert(Math.abs(a - b) <= eps, msg + ` (got ${a}, expected ~${b})`); }

// ---- RAG ----
const rag = new LocalMarkdownRagProvider("references");
assert(rag.size() > 0, "RAG indexes reference markdown files");
{
  const r = await rag.retrieve({ query: "how much emergency fund should I keep", category: "goal-planning", topK: 3 });
  assert(r.length > 0, "RAG returns snippets for an emergency-fund query");
  const topText = (r[0].text + (r[0].heading ?? "")).toLowerCase();
  assert(topText.includes("emergency") || topText.includes("buffer") || topText.includes("months"), "top RAG snippet is about emergency funds");
}
const noop = new NoopRagProvider();
assert((await noop.retrieve({ query: "x" })).length === 0, "NoopRagProvider returns nothing");

// ---- Tax providers ----
const tax = buildDefaultTaxRegistry("us-federal");
assert(tax.list().length >= 3, "tax registry has at least 3 providers");
const us = tax.get("us-federal").estimate({ taxableIncome: 90000, filingStatus: "single" });
assert(us.marginalRate === 22, "US federal marginal rate 22% for 90k single");
const flat = tax.get("flat-10").estimate({ taxableIncome: 90000, filingStatus: "single" });
near(flat.estimatedTax, 9000, "flat-10 tax for 90k is 9000");
assert(us.estimatedTax > flat.estimatedTax, "US progressive tax exceeds flat-10 at 90k");
const uk = tax.get("uk-income").estimate({ taxableIncome: 90000, filingStatus: "single" });
assert(uk.jurisdiction === "uk-income" && uk.estimatedTax > 0, "UK provider returns a positive estimate");
assert(tax.get().id === "us-federal", "default jurisdiction is us-federal");
tax.setDefault("flat-10");
assert(tax.get().id === "flat-10", "default jurisdiction can be switched");
tax.setDefault("us-federal");
try { tax.get("nope"); assert(false, "tax.get(unknown) should throw"); } catch { assert(true, "tax.get(unknown) throws"); }
const custom = createFlatTaxProvider("custom-flat", "Custom Flat 15%", 0.15);
tax.register(custom);
assert(tax.has("custom-flat"), "custom flat provider registers");

// ---- Persistence: memory ----
const mem = new MemorySessionStore();
const s1 = { sessionId: "s1", createdAt: "t0", updatedAt: "t0", profile: { clientId: "c1", currency: "USD", riskTolerance: "moderate" }, history: [], activeAdvisorIds: [], completedAdvisorIds: [], routerDecisions: [] };
await mem.save(s1);
assert(await mem.exists("s1"), "memory store saves and exists");
assert((await mem.load("s1"))?.profile.clientId === "c1", "memory store loads saved session");
assert((await mem.list()).length === 1, "memory store lists one session");

// ---- Persistence: filesystem ----
const fsDir = join("dist-test-fs-store");
if (existsSync(fsDir)) rmSync(fsDir, { recursive: true, force: true });
const fsStore = new FileSystemSessionStore(fsDir);
await fsStore.save(s1);
assert(await fsStore.exists("s1"), "filesystem store persists to disk");
assert((await fsStore.load("s1"))?.sessionId === "s1", "filesystem store reads back session");
assert((await fsStore.list()).includes("s1"), "filesystem store lists sessions");
await fsStore.delete("s1");
assert(!(await fsStore.exists("s1")), "filesystem store deletes session");
rmSync(fsDir, { recursive: true, force: true });

// ---- Engine integration: tax provider wired into tool + RAG wired ----
{
  const skill = buildSkill({ llmTransport: { async complete() { throw new Error("offline"); } }, enablePersistence: true });
  assert(skill.runtime.rag && skill.runtime.rag.size() > 0, "buildSkill wires the RAG provider when enableRagGrounding");
  assert(Boolean(skill.runtime.tax), "buildSkill wires the tax provider registry");
  // tax-estimator tool uses the registry:
  const tctx = { runtime: skill.runtime, correlationId: "t1" };
  const viaUs = await skill.tools.execute("tax-estimator", { taxableIncome: 90000, filingStatus: "single" }, tctx);
  assert(viaUs.ok && viaUs.value.jurisdiction === "us-federal", "tax tool defaults to us-federal via registry");
  const viaUk = await skill.tools.execute("tax-estimator", { taxableIncome: 90000, filingStatus: "single", jurisdiction: "uk-income" }, tctx);
  assert(viaUk.ok && viaUk.value.jurisdiction === "uk-income", "tax tool switches to uk-income when jurisdiction specified");

  // Session resume: consult twice with the same sessionId; history should accumulate.
  const profile = { clientId: "c1", currency: "USD", riskTolerance: "moderate", annualIncomeSources: [{ name: "S", amount: 90000, frequency: "annually", taxable: true }], monthlyExpenses: [{ name: "R", amount: 1600, frequency: "monthly", category: "housing", essential: true }], assets: [{ name: "S", type: "savings", value: 10000, liquid: true }], liabilities: [], goals: [], insurance: [], emergencyFundMonths: 3 };
  await skill.consult({ query: "review my debt", profile, sessionId: "resume-1" });
  await skill.consult({ query: "now check my retirement", profile, sessionId: "resume-1" });
  const resumed = await skill.loadSession("resume-1");
  assert(Boolean(resumed), "engine persists session to store on consult");
  assert((resumed?.history.length ?? 0) >= 2, "resumed session accumulates history across turns");
  const ids = await skill.listSessions();
  assert(ids.includes("resume-1"), "skill.listSessions includes the resumed session");
}

console.log(`\nFeatures: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
console.log("All feature tests passed.");
