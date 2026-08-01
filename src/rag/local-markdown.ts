/**
 * Offline, dependency-free markdown RAG provider.
 *
 * Indexes `.md` files under a directory, chunks them by markdown headings, and
 * retrieves the top-k chunks for a query using a BM25-style ranking with an
 * advisor-category affinity boost. No network, no embeddings, no tokenizer.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, basename, extname } from "node:path";
import type { RagProvider, RagQuery, RagSnippet } from "./types.js";
import type { AdvisorCategory } from "../types/session.js";

interface Chunk {
  id: string;
  source: string;
  heading?: string;
  text: string;
  tokens: string[];
  tf: Map<string, number>;
  length: number;
}

const CATEGORY_KEYWORDS: Record<AdvisorCategory, string[]> = {
  "budget-cashflow": ["budget", "cashflow", "cash-flow", "spending", "expense", "savings-rate"],
  "debt-management": ["debt", "loan", "credit", "payoff", "snowball", "avalanche", "amortization", "refinance", "consolidation"],
  investing: ["invest", "portfolio", "allocation", "stock", "bond", "diversif", "compound", "equit"],
  "retirement-tax": ["retirement", "retire", "401k", "ira", "roth", "withdrawal", "tax", "pension", "inflation"],
  "insurance-risk": ["insurance", "life-insurance", "disability", "coverage", "premium", "deductible", "liability", "umbrella"],
  "goal-planning": ["goal", "emergency-fund", "emergency fund", "down-payment", "savings", "sinking", "target"],
};

const K1 = 1.5;
const B = 0.75;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

export class LocalMarkdownRagProvider implements RagProvider {
  readonly name = "local-markdown";
  private readonly chunks: Chunk[] = [];
  private root = "";
  private readonly idf = new Map<string, number>();
  private avgdl = 0;

  constructor(directory: string) {
    this.index(resolve(directory));
  }

  private index(dir: string): void {
    if (!existsSync(dir)) return;
    const raw: Chunk[] = [];
    const walk = (d: string): void => {
      for (const entry of readdirSync(d)) {
        const full = join(d, entry);
        const st = statSync(full);
        if (st.isDirectory()) {
          walk(full);
        } else if (extname(entry) === ".md") {
          const content = readFileSync(full, "utf8");
          // Use a path-relative source id so duplicate headings across files stay unique.
          const source = full.replace(this.root + "/", "").replace(/\\/g, "/");
          raw.push(...this.chunkFile(source, content));
        }
      }
    };
    this.root = resolve(dir);
    walk(dir);
    this.chunks.push(...raw);
    this.computeIdf();
  }

  private chunkFile(source: string, content: string): Chunk[] {
    const lines = content.split(/\r?\n/);
    const chunks: Chunk[] = [];
    let heading: string | undefined;
    let buffer: string[] = [];
    const flush = (h: string | undefined, body: string[]) => {
      const text = body.join("\n").trim();
      if (text.length < 20) return;
      const tokens = tokenize(text);
      if (tokens.length === 0) return;
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      const id = `${basename(source, ".md")}#${(h ?? "intro").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
      chunks.push({ id, source, heading: h, text, tokens, tf, length: tokens.length });
    };
    for (const line of lines) {
      const m = /^(#{1,6})\s+(.*)$/.exec(line);
      if (m) {
        flush(heading, buffer);
        buffer = [];
        heading = m[2].trim();
      } else {
        buffer.push(line);
      }
    }
    flush(heading, buffer);
    return chunks;
  }

  private computeIdf(): void {
    const N = this.chunks.length;
    const df = new Map<string, number>();
    for (const c of this.chunks) {
      for (const term of c.tf.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    }
    for (const [term, d] of df) {
      this.idf.set(term, Math.log((N - d + 0.5) / (d + 0.5) + 1));
    }
    const total = this.chunks.reduce((a, c) => a + c.length, 0);
    this.avgdl = N > 0 ? total / N : 1;
  }

  size(): number {
    return this.chunks.length;
  }

  async retrieve(q: RagQuery): Promise<RagSnippet[]> {
    const k = q.topK ?? 4;
    if (this.chunks.length === 0) return [];
    const qTerms = tokenize(q.query);
    if (q.category) {
      const catKw = CATEGORY_KEYWORDS[q.category];
      qTerms.push(...catKw.map((w) => tokenize(w)).flat());
    }
    const scored: RagSnippet[] = [];
    for (const c of this.chunks) {
      let score = 0;
      for (const term of qTerms) {
        const f = c.tf.get(term);
        if (!f) continue;
        const idf = this.idf.get(term) ?? 0;
        const denom = f + K1 * (1 - B + B * (c.length / Math.max(1, this.avgdl)));
        score += (idf * (f * (K1 + 1))) / denom;
      }
      if (q.category) score *= 1 + this.categoryAffinity(c, q.category);
      if (score > 0) {
        scored.push({
          id: c.id,
          source: c.source,
          heading: c.heading,
          text: c.text.length > 600 ? c.text.slice(0, 600) + "..." : c.text,
          score: Math.round(score * 1000) / 1000,
        });
      }
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, k);
  }

  private categoryAffinity(c: Chunk, category: AdvisorCategory): number {
    const kw = CATEGORY_KEYWORDS[category];
    const hay = `${c.source} ${c.heading ?? ""} ${c.text.slice(0, 200)}`.toLowerCase();
    let hits = 0;
    for (const k of kw) if (hay.includes(k)) hits++;
    return Math.min(0.5, hits * 0.1);
  }
}

/** A no-op provider for environments where RAG is disabled. */
export class NoopRagProvider implements RagProvider {
  readonly name = "noop";
  size(): number {
    return 0;
  }
  async retrieve(): Promise<RagSnippet[]> {
    return [];
  }
}
