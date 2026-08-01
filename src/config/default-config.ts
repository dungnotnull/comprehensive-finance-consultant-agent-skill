/**
 * Default, environment-overrideable configuration.
 *
 * The defaults here are deliberately conservative (low temperature, bounded
 * token budgets, failover disabled) so that the skill is safe to run out of
 * the box. Operators override individual values through environment variables
 * (see `env.ts`) or by supplying a full config document to `loadConfig`.
 */
import type { SkillConfig } from "./schema.js";

export const DEFAULT_CONFIG: SkillConfig = {
  name: "finance-consultant",
  version: "1.2.0",
  environment: "development",
  logLevel: "info",
  featureFlags: {
    enableChainOfThoughtRouting: true,
    enableSubAdvisorParallelism: false,
    enableToolCaching: true,
    enableContextCompression: true,
    enableStructuredLogging: true,
    enableRagGrounding: true,
    enableGracefulFallback: true,
    maxConcurrentSubAdvisors: 4,
    maxSessionHistoryTurns: 20,
    riskToleranceEnforcement: true,
  },
  contextPolicy: {
    softTokenBudget: 6000,
    hardTokenBudget: 8000,
    reservedOutputTokens: 1024,
    compressionStrategy: "summarize-older",
    keepRecentTurns: 6,
  },
  llm: {
    primary: {
      name: "default-openai",
      provider: "openai",
      apiKeyEnv: "OPENAI_API_KEY",
      baseUrl: "https://api.openai.com/v1",
      parameters: {
        model: "gpt-4o-mini",
        temperature: 0.2,
        maxTokens: 2048,
        topP: 1,
        presencePenalty: 0,
        frequencyPenalty: 0,
        timeoutMs: 30000,
        maxRetries: 3,
        retryBackoffMs: 750,
      },
    },
    failover: [],
  },
  referencesDir: "references",
  assetsDir: "assets",
  tax: { defaultJurisdiction: "us-federal" },
};
