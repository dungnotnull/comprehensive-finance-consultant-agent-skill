/**
 * RAG (retrieval-augmented grounding) contracts.
 *
 * A {@link RagProvider} retrieves domain-knowledge snippets relevant to an
 * advisor category and/or a user query, so advisors can reason over grounded
 * source text in addition to their embedded domain rules. The default
 * implementation is a fully offline, dependency-free in-memory retriever over
 * markdown reference files (`references/domain/*.md`).
 */
import type { AdvisorCategory } from "../types/session.js";

export interface RagSnippet {
  /** Stable id (e.g. `budget-guidelines#savings-rate`). */
  id: string;
  /** Source file name. */
  source: string;
  /** Heading the chunk was taken from (when available). */
  heading?: string;
  /** The retrieved text. */
  text: string;
  /** Relevance score (higher = more relevant). */
  score: number;
}

export interface RagQuery {
  query: string;
  category?: AdvisorCategory;
  topK?: number;
}

export interface RagProvider {
  readonly name: string;
  retrieve(q: RagQuery): Promise<RagSnippet[]>;
  /** Number of indexed snippets (for diagnostics). */
  size(): number;
}
