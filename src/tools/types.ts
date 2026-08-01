/**
 * Tool definition contract.
 *
 * A tool is a self-describing, schema-validated, side-effect-bounded unit of
 * domain computation that agents can invoke during a consultation. Tools are
 * intentionally deterministic and free of LLM calls: they encapsulate the
 * "calculator" layer (compound interest, amortization, ratios, etc.) so the
 * advisors can reason symbolically and delegate arithmetic to validated code.
 */
import type { Result } from "../core/result.js";
import type { Runtime } from "../core/runtime.js";

export interface ToolContext {
  runtime: Runtime;
  /** The active client financial profile, when available. */
  profile?: unknown;
  /** Correlation id for tracing across logs. */
  correlationId?: string;
}

export type JsonSchemaType = "object" | "string" | "number" | "integer" | "boolean" | "array" | "null";

export interface JsonSchema {
  type?: JsonSchemaType;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: (string | number)[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  default?: unknown;
  additionalProperties?: boolean | JsonSchema;
}

export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: JsonSchema;
  readonly outputSchema: JsonSchema;
  readonly category: string;
  readonly deterministic: boolean;
  execute(input: TInput, ctx: ToolContext): Promise<Result<TOutput>> | Result<TOutput>;
}

/**
 * Validate an input object against a {@link JsonSchema}.
 *
 * Implements a focused subset of JSON Schema draft-07 (type, properties,
 * required, enum, numeric bounds, items, additionalProperties). This keeps the
 * skill dependency-free while still enforcing structural correctness on every
 * tool invocation.
 */
export function validateAgainstSchema(value: unknown, schema: JsonSchema, path = "$"): string[] {
  const errors: string[] = [];

  if (schema.type !== undefined) {
    const actual = jsonTypeOf(value);
    const expected = schema.type;
    if (expected === "number") {
      if (actual !== "number" && actual !== "integer") {
        errors.push(`${path}: expected number, got ${actual}`);
        return errors;
      }
    } else if (expected === "integer") {
      if (actual !== "integer") {
        errors.push(`${path}: expected integer, got ${actual}`);
        return errors;
      }
    } else if (actual !== expected) {
      errors.push(`${path}: expected ${expected}, got ${actual}`);
      return errors;
    }
  }

  if (schema.enum !== undefined && !schema.enum.includes(value as never)) {
    errors.push(`${path}: value ${JSON.stringify(value)} not in enum ${JSON.stringify(schema.enum)}`);
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: ${value} < minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path}: ${value} > maximum ${schema.maximum}`);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum)
      errors.push(`${path}: ${value} <= exclusiveMinimum ${schema.exclusiveMinimum}`);
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum)
      errors.push(`${path}: ${value} >= exclusiveMaximum ${schema.exclusiveMaximum}`);
  }

  if (schema.type === "object" && typeof value === "object" && value !== null && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if (schema.required) {
      for (const key of schema.required) {
        if (!(key in obj)) errors.push(`${path}: missing required property "${key}"`);
      }
    }
    if (schema.properties) {
      for (const [key, sub] of Object.entries(schema.properties)) {
        if (key in obj) errors.push(...validateAgainstSchema(obj[key], sub, `${path}.${key}`));
      }
    }
    if (schema.additionalProperties === false) {
      const known = new Set(Object.keys(schema.properties ?? {}));
      for (const key of Object.keys(obj)) {
        if (!known.has(key)) errors.push(`${path}: unknown additional property "${key}"`);
      }
    }
  }

  if (schema.type === "array" && Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (schema.items) errors.push(...validateAgainstSchema(value[i], schema.items, `${path}[${i}]`));
    }
  }

  if (schema.type === "string" && typeof value === "string") {
    if (value.length === 0 && schema.required?.length !== undefined) {
      // required handled above
    }
  }

  return errors;
}

export function jsonTypeOf(value: unknown): JsonSchemaType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "string") return "string";
  return "object";
}

