/**
 * Built-in, ready-to-use hooks that productionize the skill.
 *
 * - auditLogHooks: append a structured record of every lifecycle event to a
 *   session-local audit trail (stored on `session` under a non-enumerable
 *   audit array). Useful for compliance and post-hoc debugging.
 * - metricsHooks: increment per-stage counters and record advisor timings.
 * - stateSyncHook: persist the evolving session state snapshot after each
 *   advisor completes, enabling crash recovery / resumption.
 * - eventEmissionHooks: bridge the internal hook stream onto a
 *   {@link SkillEventEmitter} so external subscribers receive typed events.
 */
import type { HookRegistry } from "./registry.js";
import type { SkillEvents } from "./events.js";
import { SkillEventEmitter } from "./events.js";

export function registerAuditLogHooks(registry: HookRegistry): void {
  for (const stage of [
    "consultation.before", "consultation.after", "router.before", "router.after",
    "advisor.before", "advisor.after", "tool.before", "tool.after",
    "llm.before", "llm.after", "context.compressed",
  ] as const) {
    registry.register(stage, `audit:${stage}`, (ctx, payload) => {
      const session = ctx.session as SessionStateWithAudit;
      if (!session.__audit) session.__audit = [];
      session.__audit.push({ stage, at: new Date().toISOString(), payload });
    }, 10);
  }
}

export function registerMetricsHooks(registry: HookRegistry): void {
  registry.register("consultation.before", "metrics:start", (ctx) => {
    (ctx.session as SessionStateWithMetrics).__startedAt = Date.now();
  }, 20);
  registry.register("advisor.before", "metrics:advisor-start", (ctx, payload) => {
    const s = ctx.session as SessionStateWithMetrics;
    if (!s.__advisorTimings) s.__advisorTimings = {};
    s.__advisorTimings[payload.advisorId] = { start: Date.now() };
  }, 20);
  registry.register("advisor.after", "metrics:advisor-end", (ctx, payload) => {
    const s = ctx.session as SessionStateWithMetrics;
    const t = s.__advisorTimings?.[payload.advisorId];
    if (t) t.elapsedMs = Date.now() - t.start;
  }, 20);
  registry.register("llm.after", "metrics:tokens", (ctx, payload) => {
    const s = ctx.session as SessionStateWithMetrics;
    s.__totalTokens = (s.__totalTokens ?? 0) + payload.tokens;
  }, 20);
  registry.register("consultation.after", "metrics:total", (ctx) => {
    const s = ctx.session as SessionStateWithMetrics;
    if (s.__startedAt) s.__totalMs = Date.now() - s.__startedAt;
  }, 20);
}

export function registerEventEmissionHooks(registry: HookRegistry, emitter: SkillEventEmitter): void {
  const map: Partial<Record<keyof SkillEvents, "consultation.before" | "consultation.after" | "advisor.before" | "advisor.after" | "router.after" | "error">> = {
    "consultation.started": "consultation.before",
    "consultation.completed": "consultation.after",
    "advisor.started": "advisor.before",
    "advisor.completed": "advisor.after",
    "advisor.selected": "router.after",
    "error.occurred": "error",
  };
  for (const [event, stage] of Object.entries(map) as Array<[keyof SkillEvents, string]>) {
    registry.register(stage as never, `emit:${event}`, async (_ctx, payload) => {
      await emitter.emit(event, payload as never);
    }, 30);
  }
}

export function registerStateSyncHook(
  registry: HookRegistry,
  sink: (snapshot: unknown) => void | Promise<void>,
): void {
  registry.register("advisor.after", "state-sync:advisor", async (ctx) => {
    await sink(ctx.session);
  }, 40);
  registry.register("consultation.after", "state-sync:final", async (ctx) => {
    await sink(ctx.session);
  }, 40);
}

export interface SessionStateWithAudit {
  __audit?: Array<{ stage: string; at: string; payload: unknown }>;
}
export interface SessionStateWithMetrics {
  __startedAt?: number;
  __totalMs?: number;
  __totalTokens?: number;
  __advisorTimings?: Record<string, { start: number; elapsedMs?: number }>;
}
