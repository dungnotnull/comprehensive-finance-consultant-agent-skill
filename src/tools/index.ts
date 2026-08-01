/**
 * Tools barrel and default registry factory.
 */
import { ToolRegistry } from "./registry.js";
import { FINANCIAL_TOOLS } from "./financial/tools.js";
import type { Logger } from "../core/logger.js";
import type { ToolDefinition } from "./types.js";

export * from "./types.js";
export * from "./registry.js";
export * from "./financial/formulas.js";
export * from "./financial/tools.js";

/**
 * Build a registry pre-populated with every built-in tool. Caching is
 * controlled by the resolved feature flags so operators can disable it in
 * stateful environments.
 */
export function buildDefaultToolRegistry(log: Logger, enableCaching = true): ToolRegistry {
  const registry = new ToolRegistry({ log, enableCaching });
  registry.registerAll(FINANCIAL_TOOLS as ToolDefinition[]);
  return registry;
}
