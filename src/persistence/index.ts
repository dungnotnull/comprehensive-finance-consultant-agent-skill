/**
 * Persistence barrel.
 */
export * from "./types.js";
export * from "./memory-store.js";
export * from "./filesystem-store.js";
export * from "./sqlite-store.js";

import { MemorySessionStore } from "./memory-store.js";
import type { SessionStore } from "./types.js";

/**
 * Build a default session store. `memory` is the zero-dependency default;
 * callers pass an explicit store to `buildSkill` for durable persistence.
 */
export function buildDefaultSessionStore(): SessionStore {
  return new MemorySessionStore();
}
