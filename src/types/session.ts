/**
 * Session and advice-result types.
 */
import { z } from "zod";
import { FinancialProfileSchema, RiskToleranceSchema } from "./finance.js";
import type { Message } from "./messages.js";

export const SessionStateSchema = z
  .object({
    sessionId: z.string().min(1),
    createdAt: z.string(),
    updatedAt: z.string(),
    profile: FinancialProfileSchema,
    history: z.array(z.custom<Message>()).default([]),
    activeAdvisorIds: z.array(z.string()).default([]),
    completedAdvisorIds: z.array(z.string()).default([]),
    routerDecisions: z.array(z.any()).default([]),
  })
  .strict();

export type SessionState = z.infer<typeof SessionStateSchema>;

export const AdvisorCategorySchema = z.enum([
  "budget-cashflow",
  "debt-management",
  "investing",
  "retirement-tax",
  "insurance-risk",
  "goal-planning",
]);
export type AdvisorCategory = z.infer<typeof AdvisorCategorySchema>;

export const AdviceSeveritySchema = z.enum(["info", "good", "warning", "critical"]);

/**
 * Lightweight citation reference carried in consultations so every output is
 * evidence-backed. Structurally compatible with the richer Citation in
 * `src/research/citations.ts`.
 */
export const CitationRefSchema = z
  .object({
    key: z.string().min(1),
    authors: z.string().min(1),
    year: z.number().int(),
    title: z.string().min(1),
    venue: z.string().min(1),
    finding: z.string().min(1),
  })
  .strict();
export type CitationRef = z.infer<typeof CitationRefSchema>;
export type AdviceSeverity = z.infer<typeof AdviceSeveritySchema>;

export const RecommendationSchema = z
  .object({
    title: z.string().min(1),
    rationale: z.string().min(1),
    action: z.string().min(1),
    priority: z.enum(["low", "medium", "high"]).default("medium"),
    estimatedImpact: z.string().optional(),
    references: z.array(z.string()).default([]),
  })
  .strict();
export type Recommendation = z.infer<typeof RecommendationSchema>;

export const AdvisorOutputSchema = z
  .object({
    advisorId: z.string().min(1),
    category: AdvisorCategorySchema,
    summary: z.string().min(1),
    findings: z.array(z.string()).default([]),
    recommendations: z.array(RecommendationSchema).default([]),
    metrics: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
    confidence: z.number().min(0).max(1).default(0.8),
    fallbackUsed: z.boolean().default(false),
    citations: z.array(CitationRefSchema).default([]),
  })
  .strict();
export type AdvisorOutput = z.infer<typeof AdvisorOutputSchema>;

export const FinanceConsultationSchema = z
  .object({
    headlineSummary: z.string().min(1),
    riskToleranceAssessed: RiskToleranceSchema,
    advisorOutputs: z.array(AdvisorOutputSchema).default([]),
    prioritizedRecommendations: z.array(RecommendationSchema).default([]),
    nextSteps: z.array(z.string()).default([]),
    disclaimers: z.array(z.string()).default([]),
    citations: z.array(CitationRefSchema).default([]),
  })
  .strict();
export type FinanceConsultation = z.infer<typeof FinanceConsultationSchema>;

export const ConsultationRequestSchema = z
  .object({
    query: z.string().min(1),
    profile: FinancialProfileSchema,
    focusAreas: z.array(AdvisorCategorySchema).optional(),
    sessionId: z.string().min(1).optional(),
  })
  .strict();
export type ConsultationRequest = z.infer<typeof ConsultationRequestSchema>;
