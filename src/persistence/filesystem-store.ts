/**
 * Filesystem session store. Persists each session as a JSON file in a directory.
 * Zero external dependencies; resilient to process restarts.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, unlinkSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { SessionStore } from "./types.js";
import type { SessionState } from "../types/session.js";

export class FileSystemSessionStore implements SessionStore {
  readonly id = "filesystem";
  private readonly dir: string;

  constructor(directory: string) {
    this.dir = resolve(directory);
    if (!existsSync(this.dir)) mkdirSync(this.dir, { recursive: true });
  }

  private path(sessionId: string): string {
    if (!/^[A-Za-z0-9_-]+$/.test(sessionId)) throw new Error(`Invalid session id: ${sessionId}`);
    return join(this.dir, `${sessionId}.json`);
  }

  async save(state: SessionState): Promise<void> {
    writeFileSync(this.path(state.sessionId), JSON.stringify(state, null, 2), "utf8");
  }
  async load(sessionId: string): Promise<SessionState | undefined> {
    const p = this.path(sessionId);
    if (!existsSync(p)) return undefined;
    return JSON.parse(readFileSync(p, "utf8")) as SessionState;
  }
  async exists(sessionId: string): Promise<boolean> {
    return existsSync(this.path(sessionId));
  }
  async list(): Promise<string[]> {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""))
      .filter((f) => statSync(join(this.dir, `${f}.json`)).isFile());
  }
  async delete(sessionId: string): Promise<void> {
    const p = this.path(sessionId);
    if (existsSync(p)) unlinkSync(p);
  }
}
