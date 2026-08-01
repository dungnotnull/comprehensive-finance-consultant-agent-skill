/**
 * Shared advisor execution engine.
 *
 * Handles the common lifecycle every advisor shares:
 *  1. Fire `advisor.before` hooks.
 *  2. Compute deterministic baseline metrics via allowed tools (always).
 *  3. Attempt an LLM call with the advisor's system prompt, JSON mode, and the
 *     baseline metrics in context, applying context-budget management.
 *  4. Parse + validate the structured response.
 *  5. On any failure, synthesize a deterministic {@link AdvisorOutput} from the
 *     tool-computed metrics (graceful fallback) and mark `fallbackUsed`.
 *  6. Fire `advisor.after` hooks.
 *
 * This guarantees an advisor ALWAYS returns a valid, schema-compliant output,
 * even when the LLM provider is entirely unavailable.
 */
import type { AgentExecutionContext } from "./types.js";
import type { AdvisorOutput, AdvisorCategory } from "../types/session.js";
import type { Message } from "../types/messages.js";
import { LlmCallError } from "../core/errors.js";
import { AdvisorOutputSchema, RecommendationSchema } from "../types/session.js";
import { toError, type Result } from "../core/result.js";
import type { ToolRegistry } from "../tools/registry.js";
import type { Runtime } from "../core/runtime.js";
import type { FinancialProfile } from "../types/finance.js";

export interface RunAdvisorInput {
  advisorId: string;
  category: AdvisorCategory;
  systemPrompt: string;
  query: string;
  profile: FinancialProfile;
  runtime: Runtime;
  tools: ToolRegistry;
  ctx: AgentExecutionContext;
  baselineMetrics: Record<string, string | number | boolean>;
  synthesizeFallback: (metrics: Record<string, string | number | boolean>, query: string) => AdvisorOutput;
}

const OUTPUT_SCHEMA_INSTRUCTIONS = `Respond ONLY with a JSON object matching this exact schema (no prose, no markdown fences):
{
  "summary": "string — concise overall assessment for this specialty",
  "findings": ["string", ...],
  "recommendations": [
    { "title": "string", "rationale": "string", "action": "string", "priority": "low|medium|high", "estimatedImpact": "string (optional)", "references": ["string", ...] (optional) }
  ],
  "confidence": number_between_0_and_1
}`;

export async function runAdvisor(input: RunAdvisorInput): Promise<AdvisorOutput> {
  const { advisorId, category, systemPrompt, query, runtime, ctx, baselineMetrics, synthesizeFallback } = input;

  const hookCtx = { session: ctx.session, correlationId: ctx.correlationId };
  await ctx.hooks.fire("advisor.before", hookCtx, { advisorId, category });

  const metricsBlock = `Computed baseline metrics (deterministic, validated):\n${Object.entries(baselineMetrics)
    .map(([k, v]) => `- ${k}: ${v}`)
    .join("\n")}`;

  let output: AdvisorOutput;
  let fallbackUsed = false;

  try {
    // Optional RAG grounding: retrieve relevant reference snippets and inject
    // them into the system prompt so the LLM reasons over source text.
    let groundingSystemPrompt = systemPrompt;
    if (input.runtime.rag && input.runtime.config.featureFlags.enableRagGrounding) {
      const snippets = await input.runtime.rag.retrieve({ query, category, topK: 3 });
      if (snippets.length > 0) {
        const block = snippets
          .map((s, i) => `[${i + 1}] ${s.source}${s.heading ? ` > ${s.heading}` : ""}\n${s.text}`)
          .join("\n\n");
        groundingSystemPrompt = `${systemPrompt}\n\nRETRIEVED GROUNDING CONTEXT (from references):\n${block}\n\nPrefer these grounded facts; cite with citation:<key> when applicable.`;
      }
    }

    const userMessage: Message = {
      role: "user",
      content: `Client query: ${query}\n\n${metricsBlock}\n\nProvide your structured JSON assessment now.`,
    };
    const messages: Message[] = [
      { role: "system", content: groundingSystemPrompt },
      userMessage,
    ];

    await ctx.hooks.fire("llm.before", hookCtx, { messages, advisorId });

    const managed = runtime.context.budget(messages);
    const response = await runtime.llm.complete({
      messages: managed.messages,
      jsonMode: true,
      parametersOverride: { temperature: 0.2, maxTokens: 1500 },
    });

    await ctx.hooks.fire("llm.after", hookCtx, { advisorId, tokens: response.usage.totalTokens, endpoint: response.endpoint });

    const parsed = parseAdvisorJson(response.content, advisorId);
    if (!parsed.ok) {
      runtime.log.warn("Advisor LLM output unparseable, using fallback", { advisorId, error: parsed.error });
      fallbackUsed = true;
      output = markFallback(synthesizeFallback(baselineMetrics, query));
    } else {
      output = normalizeOutput(advisorId, category, parsed.value);
      output.metrics = baselineMetrics;
    }
  } catch (thrown) {
    const e = toError(thrown);
    if (e instanceof LlmCallError) {
      runtime.log.warn("Advisor LLM call failed, using deterministic fallback", { advisorId, error: e.message });
    } else {
      runtime.log.error("Advisor execution error, using fallback", { advisorId, error: e.message });
    }
    await ctx.hooks.fire("error", hookCtx, { error: e, stage: `advisor:${advisorId}` });
    fallbackUsed = true;
    output = markFallback(synthesizeFallback(baselineMetrics, query));
  }

  // Always merge deterministic metrics so numbers are never LLM-hallucinated.
  output.metrics = { ...baselineMetrics, ...output.metrics };
  output.fallbackUsed = fallbackUsed;

  // Validate the final output against the schema as a hard guarantee.
  const validation = AdvisorOutputSchema.safeParse(output);
  if (!validation.success) {
    runtime.log.error("Advisor output schema validation failed", { advisorId, errors: validation.error.issues });
    output = markFallback(synthesizeFallback(baselineMetrics, query));
  }

  await ctx.hooks.fire("advisor.after", hookCtx, { advisorId, output });
  return output;
}

function parseAdvisorJson(raw: string, advisorId: string): Result<{ summary: string; findings: string[]; recommendations: unknown[]; confidence?: number }> {
  const cleaned = stripCodeFences(raw).trim();
  try {
    const obj = JSON.parse(cleaned);
    if (typeof obj !== "object" || obj === null) throw new Error("not an object");
    return { ok: true, value: obj };
  } catch {
    return { ok: false, error: new Error(`Unparseable JSON for ${advisorId}`) };
  }
}

function stripCodeFences(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "");
    s = s.replace(/```\s*$/i, "");
  }
  return s;
}

function normalizeOutput(advisorId: string, category: AdvisorCategory, raw: { summary: string; findings: string[]; recommendations: unknown[]; confidence?: number }): AdvisorOutput {
  const recs = (Array.isArray(raw.recommendations) ? raw.recommendations : [])
    .map((r) => RecommendationSchema.safeParse(r))
    .filter((p) => p.success)
    .map((p) => (p as { success: true; data: unknown }).data as never);

  return {
    advisorId,
    category,
    summary: typeof raw.summary === "string" && raw.summary.length > 0 ? raw.summary : "Assessment completed.",
    findings: Array.isArray(raw.findings) ? raw.findings.filter((f) => typeof f === "string") : [],
    recommendations: recs,
    metrics: {},
    confidence: typeof raw.confidence === "number" ? Math.max(0, Math.min(1, raw.confidence)) : 0.8,
    fallbackUsed: false,
    citations: [],
  };
}

function markFallback(out: AdvisorOutput): AdvisorOutput {
  return { ...out, fallbackUsed: true };
}

export { OUTPUT_SCHEMA_INSTRUCTIONS };

