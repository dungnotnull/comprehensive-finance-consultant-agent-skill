/**
 * Hook registry: register, resolve, and fire hooks per lifecycle stage.
 *
 * Hooks for a stage run in ascending priority order. A failing hook is logged
 * and isolated so it cannot abort the consultation; the corresponding
 * `error` stage hooks are notified instead.
 */
import type { HookContext, HookHandler, HookRegistration, HookStage, HookPayloads } from "./types.js";
import type { Logger } from "../core/logger.js";
import { HookError } from "../core/errors.js";
import { toError } from "../core/result.js";

export interface HookRegistryOptions {
  log: Logger;
}

export class HookRegistry {
  private readonly byStage = new Map<HookStage, HookRegistration[]>();
  private readonly log: Logger;
  private readonly handlers = new Set<string>();

  constructor(opts: HookRegistryOptions) {
    this.log = opts.log.child("hooks");
  }

  register<K extends HookStage>(stage: K, id: string, handler: HookHandler<K>, priority = 100): () => void {
    if (this.handlers.has(id)) {
      throw new HookError(`Hook already registered with id: ${id}`);
    }
    this.handlers.add(id);
    const list = this.byStage.get(stage) ?? [];
    const reg: HookRegistration<K> = { id, stage, priority, handler };
    list.push(reg as unknown as HookRegistration);
    list.sort((a, b) => a.priority - b.priority);
    this.byStage.set(stage, list);
    this.log.debug("Hook registered", { stage, id, priority });
    return () => this.unregister(id);
  }

  unregister(id: string): void {
    this.handlers.delete(id);
    for (const [stage, list] of this.byStage) {
      const filtered = list.filter((r) => r.id !== id);
      if (filtered.length !== list.length) this.byStage.set(stage, filtered);
    }
  }

  has(stage: HookStage): boolean {
    return (this.byStage.get(stage)?.length ?? 0) > 0;
  }

  count(): number {
    return this.handlers.size;
  }

  async fire<K extends HookStage>(stage: K, ctx: HookContext, payload: HookPayloads[K]): Promise<void> {
    const list = this.byStage.get(stage);
    if (!list || list.length === 0) return;
    for (const reg of list) {
      try {
        await (reg.handler as HookHandler<K>)(ctx, payload);
      } catch (thrown) {
        const e = toError(thrown);
        this.log.error("Hook threw", { stage, id: reg.id, error: e.message });
        if (stage !== "error") {
          const errorList = this.byStage.get("error");
          if (errorList) {
            for (const errReg of errorList) {
              try {
                await (errReg.handler as HookHandler<"error">)(ctx, { error: new HookError(`Hook ${reg.id} failed: ${e.message}`, e), stage });
              } catch {
                /* swallow */
              }
            }
          }
        }
      }
    }
  }
}
