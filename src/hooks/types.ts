/**
 * Hook lifecycle definitions.
 *
 * Hooks are user-registered callbacks that fire at well-defined points in a
 * consultation. They enable cross-cutting concerns (audit logging, metrics,
 * state synchronization, event emission, compliance guards) without coupling
 * agents to those concerns directly.
 */
import type { SessionState } from "../types/session.js";
import type { FinanceConsultation, AdvisorOutput, AdvisorCategory } from "../types/session.js";
import type { FinancialProfile } from "../types/finance.js";
import type { Message } from "../types/messages.js";

export type HookStage =
  | "consultation.before"
  | "consultation.after"
  | "router.before"
  | "router.after"
  | "advisor.before"
  | "advisor.after"
  | "tool.before"
  | "tool.after"
  | "llm.before"
  | "llm.after"
  | "error"
  | "context.compressed";

export interface HookContext {
  session: SessionState;
  correlationId: string;
  logger?: unknown;
}

export interface HookPayloads {
  "consultation.before": { query: string; focusAreas?: AdvisorCategory[] };
  "consultation.after": { consultation: FinanceConsultation };
  "router.before": { query: string; profile: FinancialProfile };
  "router.after": { selectedAdvisors: AdvisorCategory[]; rationale: string };
  "advisor.before": { advisorId: string; category: AdvisorCategory };
  "advisor.after": { advisorId: string; output: AdvisorOutput };
  "tool.before": { name: string; input: unknown };
  "tool.after": { name: string; output: unknown; ok: boolean };
  "llm.before": { messages: Message[]; advisorId?: string };
  "llm.after": { advisorId?: string; tokens: number; endpoint: string };
  "error": { error: Error; stage: string };
  "context.compressed": { trimmedTokens: number; remainingTokens: number };
}

export type HookHandler<K extends HookStage> = (
  ctx: HookContext,
  payload: HookPayloads[K],
) => void | Promise<void>;

export interface HookRegistration<K extends HookStage = HookStage> {
  id: string;
  stage: K;
  priority: number;
  handler: HookHandler<K>;
}
