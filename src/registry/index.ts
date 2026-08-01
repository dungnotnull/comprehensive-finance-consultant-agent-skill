/**
 * Skill registry entry point and composition root.
 *
 * {@link buildSkill} constructs a fully-wired, validated skill instance from
 * configuration alone. Callers can then drive it via `engine.consult(...)`.
 *
 * The composition root also exposes the underlying registries so hosts can
 * introspect agents/tools/hook counts and register additional ones before
 * running a consultation.
 */
import { getRuntime, type Runtime } from "../core/runtime.js";
import { getConfig } from "../config/index.js";
import type { LlmTransport } from "../core/llm-client.js";
import type { SkillConfig } from "../config/schema.js";
import { buildDefaultToolRegistry, type ToolRegistry } from "../tools/index.js";
import { buildDefaultHooks, type HookRegistry } from "../hooks/index.js";
import { buildRagProvider, type RagProvider } from "../rag/index.js";
import { join } from "node:path";
import { buildDefaultTaxRegistry, type TaxProviderRegistry } from "../tax/index.js";
import { buildDefaultSessionStore, type SessionStore } from "../persistence/index.js";
import { type SkillEventEmitter } from "../hooks/index.js";
import { orchestratorAgent, ALL_ADVISORS } from "../agents/index.js";
import { SkillAgentRegistry } from "./skill-registry.js";
import { ConsultationEngine } from "./consultation-engine.js";
import type { FinanceConsultation, ConsultationRequest } from "../types/session.js";

export interface Skill {
  runtime: Runtime;
  tools: ToolRegistry;
  hooks: HookRegistry;
  events: SkillEventEmitter;
  agents: SkillAgentRegistry;
  engine: ConsultationEngine;
  store?: SessionStore;
  consult(request: ConsultationRequest): Promise<FinanceConsultation>;
  loadSession(sessionId: string): Promise<import("../types/session.js").SessionState | undefined>;
  listSessions(): Promise<string[]>;
}

export interface BuildSkillOptions {
  stateSink?: (snapshot: unknown) => void | Promise<void>;
  enableAudit?: boolean;
  enableMetrics?: boolean;
  enableEvents?: boolean;
  enableStateSync?: boolean;
  enableToolCaching?: boolean;
  /** Inject a custom LLM transport (used by tests / local stubs). */
  llmTransport?: LlmTransport;
  /** Override resolved configuration before runtime construction. */
  configOverrides?: SkillConfig;
  /** Inject a custom RAG provider (default: offline markdown retriever). */
  rag?: RagProvider;
  /** Inject a custom tax provider registry (default: us-federal + flat-10 + uk-income). */
  tax?: TaxProviderRegistry;
  /** Inject a session store for persistence/resume. */
  store?: SessionStore;
  /** Enable the default in-memory session store if no store is injected. */
  enablePersistence?: boolean;
}

export function buildSkill(opts?: BuildSkillOptions): Skill {
  const config = getConfig(opts?.configOverrides);
  const rag: RagProvider = opts?.rag ?? buildRagProvider({ enabled: config.featureFlags.enableRagGrounding, referencesDir: join(config.referencesDir, "domain") });
  const tax: TaxProviderRegistry = opts?.tax ?? buildDefaultTaxRegistry(config.tax.defaultJurisdiction);
  const runtime = getRuntime({ configOverrides: opts?.configOverrides, llmTransport: opts?.llmTransport, rag, tax });
  const tools = buildDefaultToolRegistry(runtime.log, opts?.enableToolCaching ?? runtime.config.featureFlags.enableToolCaching);
  const { registry: hooks, emitter: events } = buildDefaultHooks({
    log: runtime.log,
    enableAudit: opts?.enableAudit,
    enableMetrics: opts?.enableMetrics,
    enableEvents: opts?.enableEvents,
    enableStateSync: opts?.enableStateSync,
    stateSink: opts?.stateSink,
  });
  const agents = new SkillAgentRegistry();
  agents.register(orchestratorAgent);
  agents.registerAll(ALL_ADVISORS);
  const problems = agents.validate();
  if (problems.length > 0) {
    throw new Error(`Invalid skill registry: ${problems.join("; ")}`);
  }
  const store: SessionStore | undefined = opts?.store ?? (opts?.enablePersistence ? buildDefaultSessionStore() : undefined);
  const engine = new ConsultationEngine({ runtime, tools, hooks, agents, store });
  return { runtime, tools, hooks, events, agents, engine, store, consult: (req) => engine.consult(req), loadSession: (id) => store ? store.load(id) : Promise.resolve(undefined), listSessions: () => store ? store.list() : Promise.resolve([]) };
}

export * from "./skill-registry.js";
export * from "./consultation-engine.js";
export { orchestratorAgent, ALL_ADVISORS } from "../agents/index.js";
export type { ConsultationRequest, FinanceConsultation } from "../types/session.js";

