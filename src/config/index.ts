/**
 * Configuration loader entry point.
 *
 * Provides a single, cached, validated configuration instance used by the rest
 * of the skill. Callers should import {@link getConfig} rather than
 * constructing config objects ad-hoc.
 */
import { loadConfigFromEnv } from "./env.js";
import { SkillConfigSchema, type SkillConfig } from "./schema.js";
import { deepMerge } from "../core/deep-merge.js";

let cached: SkillConfig | undefined;

/**
 * Load and validate configuration. The first call wins and is cached for the
 * process lifetime unless {@link resetConfig} is invoked (useful in tests).
 *
 * @param overrides - Optional partial config document that is deep-merged on
 *   top of the environment-resolved defaults. Useful for tests or explicit
 *   deployment manifests.
 */
export function getConfig(overrides?: Partial<SkillConfig>): SkillConfig {
  if (cached && !overrides) return cached;
  const env = loadConfigFromEnv();
  const merged = overrides ? (deepMerge(env, overrides) as SkillConfig) : env;
  cached = SkillConfigSchema.parse(merged);
  return cached;
}

/**
 * Force the loader to re-resolve configuration on the next {@link getConfig}
 * call. Primarily intended for test isolation.
 */
export function resetConfig(): void {
  cached = undefined;
}

export { DEFAULT_CONFIG } from "./default-config.js";
export * from "./schema.js";


