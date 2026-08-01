/**
 * Chain-of-thought router.
 *
 * The orchestrator decides which sub-advisors are relevant for a given query
 * and profile. It prefers explicit caller-provided focus areas, then attempts
 * a lightweight chain-of-thought LLM routing call (constrained to the fixed
 * advisor category vocabulary), and finally falls back to a deterministic
 * keyword heuristic so routing always returns a valid decision.
 */
import type { OrchestratorAgent, AgentExecutionContext, RoutingDecision } from "../types.js";
import type { AdvisorCategory } from "../../types/session.js";
import type { FinancialProfile } from "../../types/finance.js";
import type { CitationRef } from "../../types/session.js";
import type { Message } from "../../types/messages.js";
import { toError } from "../../core/result.js";
import { resolveCitations, type Citation } from "../../research/citations.js";
import { ADVISOR_ID_TO_CATEGORY } from "../types.js";

const ALL_CATEGORIES: AdvisorCategory[] = [
  "budget-cashflow", "debt-management", "investing", "retirement-tax", "insurance-risk", "goal-planning",
];

const KEYWORDS: Record<AdvisorCategory, string[]> = {
  "budget-cashflow": ["budget", "cashflow", "cash flow", "spending", "expense", "income", "save", "saving rate", "live within"],
  "debt-management": ["debt", "loan", "credit card", "pay off", "payoff", "snowball", "avalanche", "interest", "mortgage", "refinance"],
  investing: ["invest", "portfolio", "allocation", "stock", "bond", "etf", "index fund", "diversif", "risk tolerance"],
  "retirement-tax": ["retire", "retirement", "401k", "ira", "roth", "pension", "tax", "withdrawal", "social security", "rmd"],
  "insurance-risk": ["insurance", "life insurance", "disability", "coverage", "premium", "deductible", "umbrella", "beneficiary"],
  "goal-planning": ["goal", "save for", "house", "down payment", "wedding", "college", "education", "emergency fund", "vacation", "target"],
};

function keywordRoute(query: string): RoutingDecision {
  const q = query.toLowerCase();
  const matched = new Set<AdvisorCategory>();
  for (const [cat, words] of Object.entries(KEYWORDS) as Array<[AdvisorCategory, string[]]>) {
    if (words.some((w) => q.includes(w))) matched.add(cat);
  }
  const selected = matched.size > 0 ? [...matched] : [...ALL_CATEGORIES];
  return {
    selectedAdvisors: selected,
    rationale: matched.size > 0
      ? "Keyword heuristic matched the query to advisor specialties."
      : "No specific keywords matched; routing to all advisors for a full consultation.",
    confidence: matched.size > 0 ? 0.6 : 0.3,
    fallbackUsed: true,
  };
}

async function llmRoute(
  query: string,
  profile: FinancialProfile,
  ctx: AgentExecutionContext,
): Promise<RoutingDecision> {
  const summary = profile.clientId;
  const system: Message = {
    role: "system",
    content: [
      "You are a router for a personal finance consultation skill.",
      `Available advisor categories: ${ALL_CATEGORIES.join(", ")}.`,
      "Given a client query and a short profile, decide which categories are relevant.",
      "Respond ONLY with JSON: {\"advisors\": [..category strings..], \"rationale\": \"..\", \"confidence\": 0..1}.",
      "Select between 1 and 6 categories. Do not invent categories outside the list.",
    ].join("\n"),
  };
  const user: Message = {
    role: "user",
    content: `Query: ${query}\nProfile client: ${summary}; risk tolerance: ${profile.riskTolerance}; age: ${profile.age ?? "unknown"}; net worth estimate based on assets/liabilities.`,
  };
  const managed = ctx.runtime.context.budget([system, user]);
  await ctx.hooks.fire("llm.before", { session: ctx.session, correlationId: ctx.correlationId }, { messages: managed.messages, advisorId: "orchestrator" });
  const response = await ctx.runtime.llm.complete({
    messages: managed.messages,
    jsonMode: true,
    parametersOverride: { temperature: 0, maxTokens: 300 },
  });
  await ctx.hooks.fire("llm.after", { session: ctx.session, correlationId: ctx.correlationId }, { advisorId: "orchestrator", tokens: response.usage.totalTokens, endpoint: response.endpoint });

  const cleaned = response.content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  const parsed = JSON.parse(cleaned) as { advisors?: unknown; rationale?: unknown; confidence?: unknown };
  const advisors = Array.isArray(parsed.advisors)
    ? (parsed.advisors as unknown[]).filter((c): c is AdvisorCategory =>
        typeof c === "string" && ALL_CATEGORIES.includes(c as AdvisorCategory))
    : [];
  if (advisors.length === 0) throw new Error("Router returned no valid advisors");
  return {
    selectedAdvisors: advisors,
    rationale: typeof parsed.rationale === "string" ? parsed.rationale : "LLM-selected advisor categories.",
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.7,
    fallbackUsed: false,
  };
}

export const orchestratorAgent: OrchestratorAgent = {
  id: "orchestrator",
  kind: "orchestrator",

  async route(query, profile, ctx, focusAreas) {
    await ctx.hooks.fire("router.before", { session: ctx.session, correlationId: ctx.correlationId }, { query, profile });

    let decision: RoutingDecision;

    if (focusAreas && focusAreas.length > 0) {
      decision = {
        selectedAdvisors: [...new Set(focusAreas)],
        rationale: "Caller provided explicit focus areas.",
        confidence: 1.0,
        fallbackUsed: false,
      };
    } else if (ctx.runtime.config.featureFlags.enableChainOfThoughtRouting) {
      try {
        decision = await llmRoute(query, profile, ctx);
      } catch (thrown) {
        ctx.runtime.log.warn("CoT routing failed, using keyword heuristic", { error: toError(thrown).message });
        await ctx.hooks.fire("error", { session: ctx.session, correlationId: ctx.correlationId }, { error: toError(thrown), stage: "router" });
        decision = keywordRoute(query);
      }
    } else {
      decision = keywordRoute(query);
    }

    await ctx.hooks.fire("router.after", { session: ctx.session, correlationId: ctx.correlationId }, { selectedAdvisors: decision.selectedAdvisors, rationale: decision.rationale });
    return decision;
  },

  aggregate(outputs, profile, _decision) {
    // Attach resolved citations to each advisor output from its recommendation references.
    const aggregatedCitations = new Map<string, Citation>();
    const decorated = outputs.map((o) => {
      const refs = o.recommendations.flatMap((r) => r.references ?? []);
      const cited = resolveCitations(refs);
      for (const c of cited) aggregatedCitations.set(c.key, c);
      return { ...o, citations: cited.map(toCitationRef) };
    });

    const sorted = [...decorated].sort((a, b) => rankPriority(b) - rankPriority(a));
    const allRecs = sorted.flatMap((o) => o.recommendations.map((r) => ({ ...r, references: r.references ?? [] })));
    const prioritized = allRecs
      .sort((a, b) => priorityRank(b.priority) - priorityRank(a.priority))
      .slice(0, 10);

    const headline = buildHeadline(decorated, profile);
    const nextSteps = prioritized.slice(0, 5).map((r) => r.action);
    const disclaimers = [
      "This consultation is generated by an automated system and is for informational and educational purposes only.",
      "It is not personalized financial, tax, or legal advice. Consult a licensed professional before acting.",
      "Projections are estimates based on stated assumptions and are not guarantees of future results.",
      "Recommendations are grounded in published research; see the citations block and RESEARCH-PAPER-KNOWLEDGE-BRAIN.md. Verify citations against primary sources before academic or regulatory use.",
    ];

    const riskAssessed = assessRisk(profile);

    return {
      headlineSummary: headline,
      riskToleranceAssessed: riskAssessed,
      advisorOutputs: decorated,
      prioritizedRecommendations: prioritized,
      nextSteps,
      disclaimers,
      citations: [...aggregatedCitations.values()].map(toCitationRef),
    };
  },
};

function rankPriority(o: { confidence: number; recommendations: unknown[] }): number {
  return o.confidence;
}
function priorityRank(p: "low" | "medium" | "high" | undefined): number {
  return p === "high" ? 3 : p === "medium" ? 2 : 1;
}

function assessRisk(profile: FinancialProfile): FinancialProfile["riskTolerance"] {
  // Respect the client's stated risk tolerance as the authoritative input.
  // Age-based heuristics can be surfaced as advisory findings by advisors
  // rather than overriding the declared tolerance here.
  return profile.riskTolerance;
}

function buildHeadline(outputs: { summary: string; fallbackUsed: boolean }[], profile: FinancialProfile): string {
  const fallbackCount = outputs.filter((o) => o.fallbackUsed).length;
  const prefix = fallbackCount === outputs.length && outputs.length > 0
    ? "Heuristic consultation (LLM unavailable): "
    : "";
  const main = outputs[0]?.summary ?? "Consultation completed across selected advisor specialties.";
  return `${prefix}Reviewed ${outputs.length} advisor area(s) for client ${profile.clientId}. ${main}`;
}

function toCitationRef(c: Citation): CitationRef { return { key: c.key, authors: c.authors, year: c.year, title: c.title, venue: c.venue, finding: c.finding }; }
export { ALL_CATEGORIES, ADVISOR_ID_TO_CATEGORY };


