/**
 * Lightweight token estimation without a tokenizer dependency.
 *
 * Estimates follow the well-known ~4 characters per token heuristic for
 * English/Latin text, with a word-count cross-check. The estimate is
 * intentionally conservative (rounds up) so that context-budget enforcement
 * errs toward trimming rather than overflowing the model window.
 */
const CHARS_PER_TOKEN = 4;

export function estimateTokens(input: string): number {
  if (!input) return 0;
  const charBased = Math.ceil(input.length / CHARS_PER_TOKEN);
  const wordBased = Math.ceil((input.trim().split(/\s+/).filter(Boolean).length * 4) / 3);
  return Math.max(charBased, wordBased, 1);
}

/**
 * Estimate the token cost of a JSON-serializable message object by encoding it
 * to a deterministic string first. Useful for tool-result payloads.
 */
export function estimateTokensForJson(value: unknown): number {
  try {
    return estimateTokens(JSON.stringify(value));
  } catch {
    return 0;
  }
}
