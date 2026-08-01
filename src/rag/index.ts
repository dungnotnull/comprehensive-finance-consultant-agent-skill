/**
 * RAG barrel and factory.
 */
import { LocalMarkdownRagProvider, NoopRagProvider } from "./local-markdown.js";
import type { RagProvider } from "./types.js";

export * from "./types.js";
export * from "./local-markdown.js";

/**
 * Build a RAG provider for the skill. When `enabled`, indexes the given
 * references directory; otherwise returns a no-op provider so advisors can call
 * it unconditionally without branching.
 */
export function buildRagProvider(opts: { enabled: boolean; referencesDir: string }): RagProvider {
  if (!opts.enabled) return new NoopRagProvider();
  return new LocalMarkdownRagProvider(opts.referencesDir);
}
