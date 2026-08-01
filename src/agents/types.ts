/**
 * Agent definition contract and execution context.
 *
 * An "agent" in this skill is a self-contained reasoning unit bound to a
 * domain specialty. The orchestrator is a routing agent; the sub-advisors are
 * domain agents. All share the {@link AgentDefinition} shape so the registry
 * can treat them uniformly.
 */
import type { AdvisorCategory, AdvisorOutput, FinanceConsultation } from "../types/session.js";
import type { FinancialProfile } from "../types/finance.js";
import type { Runtime } from "../core/runtime.js";
import type { ToolRegistry } from "../tools/registry.js";
import type { HookRegistry } from "../hooks/registry.js";
import type { SessionState } from "../types/session.js";

export type AgentKind = "orchestrator" | "advisor";

export interface AgentExecutionContext {
  runtime: Runtime;
  tools: ToolRegistry;
  hooks: HookRegistry;
  session: SessionState;
  profile: FinancialProfile;
  correlationId: string;
}

export interface RoutingDecision {
  selectedAdvisors: AdvisorCategory[];
  rationale: string;
  confidence: number;
  fallbackUsed: boolean;
}

export interface OrchestratorAgent {
  readonly id: string;
  readonly kind: "orchestrator";
  route(query: string, profile: FinancialProfile, ctx: AgentExecutionContext, focusAreas?: AdvisorCategory[]): Promise<RoutingDecision>;
  aggregate(outputs: AdvisorOutput[], profile: FinancialProfile, decision: RoutingDecision): FinanceConsultation;
}

export interface AdvisorAgent {
  readonly id: string;
  readonly category: AdvisorCategory;
  readonly kind: "advisor";
  readonly description: string;
  /** Tool names this advisor is allowed to invoke. */
  readonly allowedTools: string[];
  /** Build the system prompt for this advisor given a profile summary. */
  buildSystemPrompt(profileSummary: string, query: string): string;
  /** Execute the advisor and produce a structured output. */
  run(query: string, ctx: AgentExecutionContext): Promise<AdvisorOutput>;
}

export type AgentDefinition = OrchestratorAgent | AdvisorAgent;

/**
 * Shared contract for parsing the structured JSON an advisor LLM call is
 * expected to return. Falls back to a deterministic synthesis if parsing fails.
 */
export interface RawAdvisorJson {
  summary: string;
  findings: string[];
  recommendations: Array<{
    title: string;
    rationale: string;
    action: string;
    priority?: "low" | "medium" | "high";
    estimatedImpact?: string;
    references?: string[];
  }>;
  confidence?: number;
}

export const AGENT_CATEGORY_TO_ADVISOR_ID: Record<AdvisorCategory, string> = {
  "budget-cashflow": "budget-cashflow-advisor",
  "debt-management": "debt-management-advisor",
  investing: "investing-advisor",
  "retirement-tax": "retirement-tax-advisor",
  "insurance-risk": "insurance-risk-advisor",
  "goal-planning": "goal-planning-advisor",
};

export const ADVISOR_ID_TO_CATEGORY: Record<string, AdvisorCategory> = Object.fromEntries(
  Object.entries(AGENT_CATEGORY_TO_ADVISOR_ID).map(([k, v]) => [v, k as AdvisorCategory]),
) as Record<string, AdvisorCategory>;


