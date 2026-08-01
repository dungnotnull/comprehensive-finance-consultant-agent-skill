/**
 * Skill diagnostics / health check. Reports config, registry, tool, research,
 * RAG, tax, and persistence health without requiring an LLM or network.
 * Usage: node scripts/diagnostics.js [--json]
 */
import { buildSkill } from "../dist/registry/index.js";
import { CITATION_LIST } from "../dist/research/citations.js";
import { getConfig } from "../dist/config/index.js";

const json = process.argv.includes("--json");

const config = getConfig();
const skill = buildSkill();
const describe = skill.agents.describe();
const regProblems = skill.agents.validate();

const report = {
  status: regProblems.length === 0 ? "ok" : "degraded",
  skill: { name: config.name, version: config.version, environment: config.environment },
  agents: { orchestrator: describe.orchestrator, advisors: describe.advisors.length, registryProblems: regProblems },
  tools: { count: skill.tools.list().length, names: skill.tools.list().map((t) => t.name) },
  hooks: { count: skill.hooks.count() },
  research: { citations: CITATION_LIST.length, keys: CITATION_LIST.map((c) => c.key) },
  rag: { provider: skill.runtime.rag?.name ?? "none", snippets: skill.runtime.rag?.size() ?? 0 },
  tax: { default: skill.runtime.tax?.defaultJurisdiction ?? "none", providers: skill.runtime.tax?.list().length ?? 0 },
  context: { softTokenBudget: config.contextPolicy.softTokenBudget, hardTokenBudget: config.contextPolicy.hardTokenBudget },
  llm: { primary: config.llm.primary.name, model: config.llm.primary.parameters.model, failoverCount: config.llm.failover.length },
  persistence: { store: skill.store?.id ?? "none" },
};

if (json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log("Finance Consultant Skill diagnostics: " + report.status.toUpperCase());
  console.log("  Skill: " + report.skill.name + " v" + report.skill.version + " (" + report.skill.environment + ")");
  console.log("  Orchestrator: " + report.agents.orchestrator);
  console.log("  Advisors: " + report.agents.advisors + " (problems: " + report.agents.registryProblems.length + ")");
  console.log("  Tools: " + report.tools.count);
  console.log("  Hooks: " + report.hooks.count);
  console.log("  Research citations: " + report.research.citations);
  console.log("  RAG: " + report.rag.provider + " (" + report.rag.snippets + " snippets)");
  console.log("  Tax: default=" + report.tax.default + ", providers=" + report.tax.providers);
  console.log("  LLM primary: " + report.llm.primary + " (" + report.llm.model + "), failover: " + report.llm.failoverCount);
  console.log("  Context budget: " + report.context.softTokenBudget + "/" + report.context.hardTokenBudget + " tokens (soft/hard)");
  console.log("  Persistence: " + report.persistence.store);
}
process.exit(regProblems.length === 0 ? 0 : 1);
