/**
 * Agent skill registry.
 *
 * A type-safe registry for {@link AgentDefinition}s. Supports both orchestrator
 * and advisor agents, resolution by id and by advisor category, and a
 * self-check (`validate`) that ensures the registry is internally consistent
 * (exactly one orchestrator, all advisor categories covered, no duplicate ids).
 */
import type { AgentDefinition, OrchestratorAgent, AdvisorAgent } from "../agents/types.js";
import { AGENT_CATEGORY_TO_ADVISOR_ID, ADVISOR_ID_TO_CATEGORY } from "../agents/types.js";
import type { AdvisorCategory } from "../types/session.js";
import { RegistryError } from "../core/errors.js";

export class SkillAgentRegistry {
  private readonly agents = new Map<string, AgentDefinition>();
  private orchestrator?: OrchestratorAgent;

  constructor() {}

  register(agent: AgentDefinition): void {
    if (this.agents.has(agent.id)) {
      throw new RegistryError(`Agent already registered: ${agent.id}`);
    }
    this.agents.set(agent.id, agent);
    if (agent.kind === "orchestrator") {
      this.orchestrator = agent;
    }
  }

  registerAll(agents: AgentDefinition[]): void {
    for (const a of agents) this.register(a);
  }

  get(id: string): AgentDefinition {
    const a = this.agents.get(id);
    if (!a) throw new RegistryError(`Agent not found: ${id}`);
    return a;
  }

  getOrchestrator(): OrchestratorAgent {
    if (!this.orchestrator) throw new RegistryError("No orchestrator agent registered");
    return this.orchestrator;
  }

  getAdvisorByCategory(category: AdvisorCategory): AdvisorAgent {
    const id = AGENT_CATEGORY_TO_ADVISOR_ID[category];
    const a = this.agents.get(id);
    if (!a || a.kind !== "advisor") throw new RegistryError(`No advisor for category: ${category}`);
    return a;
  }

  listAdvisors(): AdvisorAgent[] {
    return [...this.agents.values()].filter((a): a is AdvisorAgent => a.kind === "advisor");
  }

  has(id: string): boolean {
    return this.agents.has(id);
  }

  /**
   * Validate registry consistency. Returns a list of problems (empty = valid).
   */
  validate(): string[] {
    const problems: string[] = [];
    if (!this.orchestrator) problems.push("No orchestrator agent registered");
    const advisors = this.listAdvisors();
    const ids = new Set<string>();
    const categories = new Set<AdvisorCategory>();
    for (const a of advisors) {
      if (ids.has(a.id)) problems.push(`Duplicate advisor id: ${a.id}`);
      ids.add(a.id);
      if (categories.has(a.category)) problems.push(`Duplicate category: ${a.category}`);
      categories.add(a.category);
    }
    const expected: AdvisorCategory[] = ["budget-cashflow", "debt-management", "investing", "retirement-tax", "insurance-risk", "goal-planning"];
    for (const c of expected) if (!categories.has(c)) problems.push(`Missing advisor for category: ${c}`);
    // Ensure advisor ids match the category->id map.
    for (const a of advisors) {
      if (AGENT_CATEGORY_TO_ADVISOR_ID[a.category] !== a.id) {
        problems.push(`Advisor id mismatch for ${a.category}: expected ${AGENT_CATEGORY_TO_ADVISOR_ID[a.category]}, got ${a.id}`);
      }
    }
    return problems;
  }

  describe() {
    return {
      orchestrator: this.orchestrator?.id ?? null,
      advisors: this.listAdvisors().map((a) => ({ id: a.id, category: a.category, description: a.description, allowedTools: a.allowedTools })),
    };
  }
}

export { AGENT_CATEGORY_TO_ADVISOR_ID, ADVISOR_ID_TO_CATEGORY };

