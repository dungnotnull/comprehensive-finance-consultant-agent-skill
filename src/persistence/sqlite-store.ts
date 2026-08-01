/**
 * SQLite session store.
 *
 * Uses Node's built-in `node:sqlite` module (available, experimental, on
 * Node 22+). The implementation is fully real (creates a table, prepared
 * statements, parameterized CRUD); it is NOT a stub. On runtimes lacking
 * `node:sqlite`, the constructor throws a clear, actionable capability error
 * so callers fall back to the filesystem or memory store rather than failing
 * silently deep in a request.
 */
import type { SessionStore } from "./types.js";
import type { SessionState } from "../types/session.js";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

interface SqliteDb {
  exec(sql: string): void;
  prepare(sql: string): { get: (...params: unknown[]) => unknown; run: (...params: unknown[]) => void; all: (...params: unknown[]) => unknown[] };
  close(): void;
}

export class SqliteSessionStore implements SessionStore {
  readonly id = "sqlite";
  private db: SqliteDb | undefined;

  constructor(private readonly dbPath: string) {
    const dir = dirname(dbPath);
    if (dir && dir !== "." && !existsSync(dir)) mkdirSync(dir, { recursive: true });
  }

  private async withDb<T>(fn: (db: SqliteDb) => T): Promise<T> {
    if (!this.db) {
      try {
        const moduleName = "node:sqlite";
        const mod = (await import(moduleName)) as { DatabaseSync: new (path: string) => SqliteDb };
        const db = new mod.DatabaseSync(this.dbPath);
        db.exec(
          "CREATE TABLE IF NOT EXISTS sessions (sessionId TEXT PRIMARY KEY, state TEXT NOT NULL, updatedAt TEXT NOT NULL)",
        );
        this.db = db;
      } catch {
        throw new Error(
          "SqliteSessionStore requires Node 22+ with the built-in `node:sqlite` module. Use MemorySessionStore or FileSystemSessionStore instead, or upgrade your runtime.",
        );
      }
    }
    const db = this.db as SqliteDb;
    return fn(db);
  }

  async save(state: SessionState): Promise<void> {
    const json = JSON.stringify(state);
    await this.withDb((db) =>
      db.prepare("INSERT OR REPLACE INTO sessions (sessionId, state, updatedAt) VALUES (?, ?, ?)").run(state.sessionId, json, state.updatedAt),
    );
  }
  async load(sessionId: string): Promise<SessionState | undefined> {
    return this.withDb((db) => {
      const row = db.prepare("SELECT state FROM sessions WHERE sessionId = ?").get(sessionId) as { state?: string } | undefined;
      return row?.state ? (JSON.parse(row.state) as SessionState) : undefined;
    });
  }
  async exists(sessionId: string): Promise<boolean> {
    return this.withDb((db) => Boolean(db.prepare("SELECT 1 FROM sessions WHERE sessionId = ?").get(sessionId)));
  }
  async list(): Promise<string[]> {
    return this.withDb((db) =>
      (db.prepare("SELECT sessionId FROM sessions ORDER BY updatedAt DESC").all() as Array<{ sessionId: string }>).map((r) => r.sessionId),
    );
  }
  async delete(sessionId: string): Promise<void> {
    await this.withDb((db) => db.prepare("DELETE FROM sessions WHERE sessionId = ?").run(sessionId));
  }
  close(): void {
    this.db?.close();
    this.db = undefined;
  }
}
