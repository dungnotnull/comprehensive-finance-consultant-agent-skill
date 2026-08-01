/**
 * Consultation execution engine.
 *
 * The single entry point that turns a {@link ConsultationRequest} into a fully
 * validated {@link FinanceConsultation}. It wires the runtime, tools, hooks,
 * and agent registry together and orchestrates the router -> advisors ->
 * aggregation pipeline with production-grade error handling, optional
 * parallelism, and full hook lifecycle emission.
 */
import { ConsultationRequest, FinanceConsultation, AdvisorOutput, AdvisorCategory, SessionState } from "../types/session.js";
import type { Runtime } from "../core/runtime.js";
import type { ToolRegistry } from "../tools/registry.js";
import type { HookRegistry } from "../hooks/registry.js";
import { SkillAgentRegistry } from "./skill-registry.js";
import type { AgentExecutionContext } from "../agents/types.js";
import type { SessionStore } from "../persistence/types.js";
import { RoutingError, StateValidationError } from "../core/errors.js";
import { randomUUID } from "node:crypto";
import { toError } from "../core/result.js";
import { FinancialProfileSchema } from "../types/finance.js";
import { z } from "zod";

export interface EngineOptions {
  runtime: Runtime;
  tools: ToolRegistry;
  hooks: HookRegistry;
  agents: SkillAgentRegistry;
  store?: SessionStore;
}

export class ConsultationEngine {
  constructor(private readonly opts: EngineOptions) {}

  get store(): SessionStore | undefined {
    return this.opts.store;
  }

  async consult(request: ConsultationRequest): Promise<FinanceConsultation> {
    const parsed = z.object({
      query: z.string().min(1),
      profile: z.any(),
      focusAreas: z.array(z.any()).optional(),
    }).safeParse(request);
    if (!parsed.success) {
      throw new RoutingError(`Invalid consultation request: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
    }

    // Validate the client financial profile against the canonical schema before
    // any computation runs. This guarantees every downstream tool/agent receives a
    // well-formed profile and fails loudly on malformed input.
    const profileCheck = FinancialProfileSchema.safeParse(request.profile);
    if (!profileCheck.success) {
      const issues = profileCheck.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new StateValidationError(`Invalid financial profile: ${issues}`);
    }
    request.profile = profileCheck.data;

    const correlationId = randomUUID();
    // Session creation or resumption. When a store is configured and a
    // sessionId is provided, resume the existing session (preserving history);
    // otherwise create a fresh session.
    let session: SessionState;
    const requestedSessionId = request.sessionId;
    if (this.opts.store && requestedSessionId) {
      const loaded = await this.opts.store.load(requestedSessionId);
      session = loaded ?? {
        sessionId: requestedSessionId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        profile: request.profile,
        history: [],
        activeAdvisorIds: [],
        completedAdvisorIds: [],
        routerDecisions: [],
      };
    } else {
      session = {
        sessionId: requestedSessionId ?? randomUUID(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        profile: request.profile,
        history: [],
        activeAdvisorIds: [],
        completedAdvisorIds: [],
        routerDecisions: [],
      };
    }
    // Append this turn to the session history.
    session.history.push({ role: "user", content: request.query });

    const ctx: AgentExecutionContext = {
      runtime: this.opts.runtime,
      tools: this.opts.tools,
      hooks: this.opts.hooks,
      session,
      profile: request.profile,
      correlationId,
    };

    const hookCtx = { session, correlationId };
    await this.opts.hooks.fire("consultation.before", hookCtx, { query: request.query, focusAreas: request.focusAreas });

    const orchestrator = this.opts.agents.getOrchestrator();
    const decision = await orchestrator.route(request.query, request.profile, ctx, request.focusAreas);
    session.routerDecisions.push({ selectedAdvisors: decision.selectedAdvisors, rationale: decision.rationale, confidence: decision.confidence });

    const outputs = await this.runAdvisors(decision.selectedAdvisors, request.query, ctx);

    const consultation = orchestrator.aggregate(outputs, request.profile, decision);

    session.updatedAt = new Date().toISOString();
    await this.opts.hooks.fire("consultation.after", hookCtx, { consultation });

    // Persist the (possibly resumed) session when a store is configured.
    if (this.opts.store) {
      try {
        await this.opts.store.save(session);
      } catch (e) {
        this.opts.runtime.log.warn("Failed to persist session", { sessionId: session.sessionId, error: (e as Error).message });
      }
    }

    return consultation;
  }

  private async runAdvisors(
    categories: AdvisorCategory[],
    query: string,
    ctx: AgentExecutionContext,
  ): Promise<AdvisorOutput[]> {
    const advisors = categories.map((c) => this.opts.agents.getAdvisorByCategory(c));
    ctx.session.activeAdvisorIds = advisors.map((a) => a.id);

    const parallel = this.opts.runtime.config.featureFlags.enableSubAdvisorParallelism;
    const maxConcurrent = this.opts.runtime.config.featureFlags.maxConcurrentSubAdvisors;

    if (parallel) {
      return this.runParallel(advisors, query, ctx, maxConcurrent);
    }
    return this.runSequential(advisors, query, ctx);
  }

  private async runSequential(advisors: ReturnType<SkillAgentRegistry["getAdvisorByCategory"]>[], query: string, ctx: AgentExecutionContext): Promise<AdvisorOutput[]> {
    const outputs: AdvisorOutput[] = [];
    for (const advisor of advisors) {
      const out = await this.runOne(advisor, query, ctx);
      outputs.push(out);
      ctx.session.completedAdvisorIds.push(advisor.id);
    }
    return outputs;
  }

  private async runParallel(advisors: ReturnType<SkillAgentRegistry["getAdvisorByCategory"]>[], query: string, ctx: AgentExecutionContext, maxConcurrent: number): Promise<AdvisorOutput[]> {
    const results = new Array<AdvisorOutput>(advisors.length);
    let index = 0;
    const workers = new Array(Math.min(maxConcurrent, advisors.length)).fill(0).map(async () => {
      while (index < advisors.length) {
        const my = index++;
        const out = await this.runOne(advisors[my], query, ctx);
        results[my] = out;
        ctx.session.completedAdvisorIds.push(advisors[my].id);
      }
    });
    await Promise.all(workers);
    return results;
  }

  private async runOne(advisor: ReturnType<SkillAgentRegistry["getAdvisorByCategory"]>, query: string, ctx: AgentExecutionContext): Promise<AdvisorOutput> {
    try {
      const out = await advisor.run(query, ctx);
      return out;
    } catch (thrown) {
      const e = toError(thrown);
      this.opts.runtime.log.error("Advisor crashed, synthesizing fallback", { advisorId: advisor.id, error: e.message });
      await this.opts.hooks.fire("error", { session: ctx.session, correlationId: ctx.correlationId }, { error: e, stage: `advisor-run:${advisor.id}` });
      // Last-resort fallback: minimal valid output.
      return {
        advisorId: advisor.id,
        category: advisor.category,
        summary: `Unable to complete ${advisor.category} analysis; review inputs and retry.`,
        findings: [`Advisor encountered an error: ${e.message}`],
        recommendations: [],
        metrics: {},
        confidence: 0.1,
        fallbackUsed: true,
        citations: [],
      };
    }
  }
}

export { SkillAgentRegistry };

