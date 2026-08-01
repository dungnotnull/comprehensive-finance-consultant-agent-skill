/**
 * In-memory session store. Default; useful for tests and ephemeral runtimes.
 */
import type { SessionStore } from "./types.js";
import type { SessionState } from "../types/session.js";

export class MemorySessionStore implements SessionStore {
  readonly id = "memory";
  private readonly map = new Map<string, SessionState>();

  async save(state: SessionState): Promise<void> {
    this.map.set(state.sessionId, { ...state });
  }
  async load(sessionId: string): Promise<SessionState | undefined> {
    const s = this.map.get(sessionId);
    return s ? { ...s } : undefined;
  }
  async exists(sessionId: string): Promise<boolean> {
    return this.map.has(sessionId);
  }
  async list(): Promise<string[]> {
    return [...this.map.keys()];
  }
  async delete(sessionId: string): Promise<void> {
    this.map.delete(sessionId);
  }
  size(): number {
    return this.map.size;
  }
}
