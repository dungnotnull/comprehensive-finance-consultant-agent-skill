/**
 * Type-safe configuration schema for the Finance Consultant Skill.
 *
 * All runtime configuration is validated through Zod schemas so that invalid
 * or partial configuration is rejected loudly at startup instead of failing
 * silently deep inside an agent execution.
 */
import { z } from "zod";

/**
 * Logging verbosity levels. Maps directly to structured log severities.
 */
export const LogLevelSchema = z
  .enum(["trace", "debug", "info", "warn", "error", "fatal"])
  .default("info");

/**
 * LLM provider descriptor. The skill is provider-agnostic: any client that
 * implements the chat-completion contract can be wired in via the `provider`
 * field. The default ships with an OpenAI-compatible client.
 */
export const LlmProviderSchema = z
  .enum(["openai", "anthropic", "local", "custom"])
  .default("openai");

/**
 * Per-model parameters that govern sampling and response shaping.
 */
export const LlmParametersSchema = z
  .object({
    model: z.string().min(1).default("gpt-4o-mini"),
    temperature: z.number().min(0).max(2).default(0.2),
    maxTokens: z.number().int().positive().default(2048),
    topP: z.number().min(0).max(1).default(1),
    presencePenalty: z.number().min(-2).max(2).default(0),
    frequencyPenalty: z.number().min(-2).max(2).default(0),
    timeoutMs: z.number().int().positive().default(30000),
    maxRetries: z.number().int().min(0).max(10).default(3),
    retryBackoffMs: z.number().int().positive().default(750),
  })
  .strict();

/**
 * Connection configuration for a single LLM provider endpoint. Multiple
 * endpoints enable graceful failover when the primary provider is unavailable.
 */
export const LlmEndpointSchema = z
  .object({
    name: z.string().min(1),
    provider: LlmProviderSchema,
    apiKeyEnv: z.string().default("OPENAI_API_KEY"),
    baseUrl: z.string().url().default("https://api.openai.com/v1"),
    parameters: LlmParametersSchema,
  })
  .strict();

/**
 * System-wide feature flags. Flags are read at runtime via the FeatureFlags
 * service, allowing safe rollout / rollback of behaviour without code changes.
 */
export const FeatureFlagsSchema = z
  .object({
    enableChainOfThoughtRouting: z.boolean().default(true),
    enableSubAdvisorParallelism: z.boolean().default(false),
    enableToolCaching: z.boolean().default(true),
    enableContextCompression: z.boolean().default(true),
    enableStructuredLogging: z.boolean().default(true),
    enableRagGrounding: z.boolean().default(true),
    enableGracefulFallback: z.boolean().default(true),
    maxConcurrentSubAdvisors: z.number().int().min(1).max(16).default(4),
    maxSessionHistoryTurns: z.number().int().min(1).max(100).default(20),
    riskToleranceEnforcement: z.boolean().default(true),
  })
  .strict();

/**
 * Context-window management policy. Governs how the runtime trims,
 * compresses, and budgets tokens before invoking an LLM.
 */
export const ContextPolicySchema = z
  .object({
    softTokenBudget: z.number().int().positive().default(6000),
    hardTokenBudget: z.number().int().positive().default(8000),
    reservedOutputTokens: z.number().int().positive().default(1024),
    compressionStrategy: z
      .enum(["rolling-window", "summarize-older", "drop-oldest"])
      .default("summarize-older"),
    keepRecentTurns: z.number().int().min(1).default(6),
  })
  .strict();

/**
 * The root skill configuration object.
 */
export const SkillConfigSchema = z
  .object({
    name: z.string().min(1).default("finance-consultant"),
    version: z.string().min(1).default("1.0.0"),
    environment: z.enum(["development", "staging", "production"]).default("development"),
    logLevel: LogLevelSchema,
    featureFlags: FeatureFlagsSchema,
    contextPolicy: ContextPolicySchema,
    llm: z
      .object({
        primary: LlmEndpointSchema,
        failover: z.array(LlmEndpointSchema).default([]),
      })
      .strict(),
    referencesDir: z.string().default("references"),
    assetsDir: z.string().default("assets"),
    tax: z.object({ defaultJurisdiction: z.string().min(1).default("us-federal") }).strict().default({ defaultJurisdiction: "us-federal" }),
  })
  .strict();

export type SkillConfig = z.infer<typeof SkillConfigSchema>;
export type FeatureFlags = z.infer<typeof FeatureFlagsSchema>;
export type LlmParameters = z.infer<typeof LlmParametersSchema>;
export type LlmEndpoint = z.infer<typeof LlmEndpointSchema>;
export type ContextPolicy = z.infer<typeof ContextPolicySchema>;
export type LogLevel = z.infer<typeof LogLevelSchema>;
export type LlmProvider = z.infer<typeof LlmProviderSchema>;

export { z };

