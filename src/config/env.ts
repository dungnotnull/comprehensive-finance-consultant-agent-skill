/**
 * Environment-variable based configuration overrides.
 *
 * Reads well-known environment variables and merges them onto the default
 * configuration. Parsing is strict: malformed numeric values are rejected
 * with a clear error so misconfiguration never silently degrades behaviour.
 */
import { DEFAULT_CONFIG } from "./default-config.js";
import { SkillConfigSchema, type SkillConfig } from "./schema.js";

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  const v = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(v)) return true;
  if (["0", "false", "no", "off"].includes(v)) return false;
  throw new Error(`Invalid boolean environment value: "${value}"`);
}

function parseInt32(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) throw new Error(`Invalid integer environment value: "${value}"`);
  return n;
}

function parseFloatNumber(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const n = Number.parseFloat(value);
  if (Number.isNaN(n)) throw new Error(`Invalid numeric environment value: "${value}"`);
  return n;
}

/**
 * Produce a config object that starts from {@link DEFAULT_CONFIG} and applies
 * any present environment overrides. The result is validated against
 * {@link SkillConfigSchema} before being returned.
 */
export function loadConfigFromEnv(env: NodeJS.ProcessEnv = process.env): SkillConfig {
  const cfg: SkillConfig = {
    ...DEFAULT_CONFIG,
    name: env.SKILL_NAME ?? DEFAULT_CONFIG.name,
    version: env.SKILL_VERSION ?? DEFAULT_CONFIG.version,
    environment: (env.NODE_ENV as SkillConfig["environment"]) ?? DEFAULT_CONFIG.environment,
    logLevel: (env.LOG_LEVEL as SkillConfig["logLevel"]) ?? DEFAULT_CONFIG.logLevel,
    featureFlags: {
      ...DEFAULT_CONFIG.featureFlags,
      enableChainOfThoughtRouting: parseBool(
        env.FC_ENABLE_COT_ROUTING,
        DEFAULT_CONFIG.featureFlags.enableChainOfThoughtRouting,
      ),
      enableSubAdvisorParallelism: parseBool(
        env.FC_ENABLE_PARALLELISM,
        DEFAULT_CONFIG.featureFlags.enableSubAdvisorParallelism,
      ),
      enableToolCaching: parseBool(env.FC_ENABLE_TOOL_CACHE, DEFAULT_CONFIG.featureFlags.enableToolCaching),
      enableContextCompression: parseBool(
        env.FC_ENABLE_CONTEXT_COMPRESSION,
        DEFAULT_CONFIG.featureFlags.enableContextCompression,
      ),
      enableRagGrounding: parseBool(env.FC_ENABLE_RAG, DEFAULT_CONFIG.featureFlags.enableRagGrounding),
      enableGracefulFallback: parseBool(
        env.FC_ENABLE_FALLBACK,
        DEFAULT_CONFIG.featureFlags.enableGracefulFallback,
      ),
      maxConcurrentSubAdvisors: parseInt32(
        env.FC_MAX_CONCURRENT_ADVISORS,
        DEFAULT_CONFIG.featureFlags.maxConcurrentSubAdvisors,
      ),
      maxSessionHistoryTurns: parseInt32(
        env.FC_MAX_HISTORY_TURNS,
        DEFAULT_CONFIG.featureFlags.maxSessionHistoryTurns,
      ),
    },
    contextPolicy: {
      ...DEFAULT_CONFIG.contextPolicy,
      softTokenBudget: parseInt32(env.FC_SOFT_TOKEN_BUDGET, DEFAULT_CONFIG.contextPolicy.softTokenBudget),
      hardTokenBudget: parseInt32(env.FC_HARD_TOKEN_BUDGET, DEFAULT_CONFIG.contextPolicy.hardTokenBudget),
      reservedOutputTokens: parseInt32(
        env.FC_RESERVED_OUTPUT_TOKENS,
        DEFAULT_CONFIG.contextPolicy.reservedOutputTokens,
      ),
    },
    tax: {
      defaultJurisdiction: env.FC_TAX_JURISDICTION ?? DEFAULT_CONFIG.tax.defaultJurisdiction,
    },
    llm: {
      primary: {
        ...DEFAULT_CONFIG.llm.primary,
        apiKeyEnv: env.LLM_API_KEY_ENV ?? DEFAULT_CONFIG.llm.primary.apiKeyEnv,
        baseUrl: env.LLM_BASE_URL ?? DEFAULT_CONFIG.llm.primary.baseUrl,
        parameters: {
          ...DEFAULT_CONFIG.llm.primary.parameters,
          model: env.LLM_MODEL ?? DEFAULT_CONFIG.llm.primary.parameters.model,
          temperature: parseFloatNumber(
            env.LLM_TEMPERATURE,
            DEFAULT_CONFIG.llm.primary.parameters.temperature,
          ),
          maxTokens: parseInt32(env.LLM_MAX_TOKENS, DEFAULT_CONFIG.llm.primary.parameters.maxTokens),
          timeoutMs: parseInt32(env.LLM_TIMEOUT_MS, DEFAULT_CONFIG.llm.primary.parameters.timeoutMs),
          maxRetries: parseInt32(env.LLM_MAX_RETRIES, DEFAULT_CONFIG.llm.primary.parameters.maxRetries),
        },
      },
      failover: DEFAULT_CONFIG.llm.failover,
    },
  };

  return SkillConfigSchema.parse(cfg);
}
