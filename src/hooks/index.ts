/**
 * Hooks barrel and factory.
 */
import { HookRegistry } from "./registry.js";
import { SkillEventEmitter } from "./events.js";
import {
  registerAuditLogHooks,
  registerMetricsHooks,
  registerEventEmissionHooks,
  registerStateSyncHook,
} from "./builtin.js";
import type { Logger } from "../core/logger.js";

export * from "./types.js";
export * from "./emitter.js";
export * from "./registry.js";
export * from "./events.js";
export * from "./builtin.js";

export interface BuildHooksOptions {
  log: Logger;
  enableAudit?: boolean;
  enableMetrics?: boolean;
  enableEvents?: boolean;
  enableStateSync?: boolean;
  stateSink?: (snapshot: unknown) => void | Promise<void>;
  emitter?: SkillEventEmitter;
}

/**
 * Construct a {@link HookRegistry} pre-populated with the production built-in
 * hooks. Every built-in layer is opt-out so operators can disable individual
 * concerns (e.g. disable audit logging in memory-constrained runtimes).
 */
export function buildDefaultHooks(opts: BuildHooksOptions): { registry: HookRegistry; emitter: SkillEventEmitter } {
  const registry = new HookRegistry({ log: opts.log });
  const emitter = opts.emitter ?? new SkillEventEmitter();

  if (opts.enableAudit ?? true) registerAuditLogHooks(registry);
  if (opts.enableMetrics ?? true) registerMetricsHooks(registry);
  if (opts.enableEvents ?? true) registerEventEmissionHooks(registry, emitter);
  if ((opts.enableStateSync ?? false) && opts.stateSink) {
    registerStateSyncHook(registry, opts.stateSink);
  }
  return { registry, emitter };
}
