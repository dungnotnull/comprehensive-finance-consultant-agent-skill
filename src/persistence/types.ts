/**
 * Session persistence contracts.
 *
 * A {@link SessionStore} persists {@link SessionState} snapshots so a
 * consultation can be resumed across process restarts. Three implementations
 * ship: an in-memory store (default), a filesystem store (JSON files, zero
 * dependencies), and a SQLite store (uses Node's built-in `node:sqlite`,
 * available on Node 22+, with a clear capability error otherwise).
 */
import type { SessionState } from "../types/session.js";

export interface SessionStore {
  readonly id: string;
  save(state: SessionState): Promise<void>;
  load(sessionId: string): Promise<SessionState | undefined>;
  exists(sessionId: string): Promise<boolean>;
  list(): Promise<string[]>;
  delete?(sessionId: string): Promise<void>;
}
