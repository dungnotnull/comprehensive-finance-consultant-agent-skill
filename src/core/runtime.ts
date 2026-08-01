/**
 * Runtime context: a single, dependency-injected bundle of cross-cutting
 * services (config, logger, LLM client, context manager, optional RAG
 * provider, optional tax provider, optional session store) that every agent,
 * tool, and hook receives. Centralizing these avoids global singletons and
 * makes the skill fully testable.
 */
import type { LlmEndpoint } from "../config/schema.js";
import { getConfig } from "../config/index.js";
import { createLogger, Logger } from "./logger.js";
import { LlmClient, type LlmTransport } from "./llm-client.js";
import { ContextManager } from "./context-manager.js";
import type { RagProvider } from "../rag/types.js";
import type { TaxProviderRegistry } from "../tax/types.js";

export interface Runtime {
  config: import("../config/schema.js").SkillConfig;
  log: Logger;
  llm: LlmClient;
  context: ContextManager;
  rag?: RagProvider;
  tax?: TaxProviderRegistry;
}

let runtime: Runtime | undefined;

export interface RuntimeOverrides {
  configOverrides?: Parameters<typeof getConfig>[0];
  llmOverrides?: { primary?: LlmEndpoint; failover?: LlmEndpoint[] };
  llmTransport?: LlmTransport;
  rag?: RagProvider;
  tax?: TaxProviderRegistry;
}

export function getRuntime(opts?: RuntimeOverrides): Runtime {
  if (runtime && !opts) return runtime;

  const config = getConfig(opts?.configOverrides);
  const log = createLogger(config.logLevel, config.name, config.environment === "development");

  const primary = opts?.llmOverrides?.primary ?? config.llm.primary;
  const failover = opts?.llmOverrides?.failover ?? config.llm.failover;

  const llm = new LlmClient({
    primary,
    failover,
    log,
    gracefulFallback: config.featureFlags.enableGracefulFallback,
    transport: opts?.llmTransport,
  });

  const context = new ContextManager(config.contextPolicy);

  runtime = { config, log, llm, context, rag: opts?.rag, tax: opts?.tax };
  return runtime;
}

/** Reset the cached runtime. Intended for test isolation. */
export function resetRuntime(): void {
  runtime = undefined;
}
