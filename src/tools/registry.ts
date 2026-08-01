/**
 * Tool registry: register, resolve, and execute tools.
 *
 * Execution always validates input and output against the tool's declared
 * JSON Schemas, providing a hard boundary between untrusted/LLM-produced
 * arguments and the deterministic compute layer. Caching of deterministic
 * tools is keyed by a stable hash of their validated input.
 */
import type { ToolDefinition, ToolContext, JsonSchema } from "./types.js";
import { validateAgainstSchema } from "./types.js";
import { ToolExecutionError, ToolValidationError } from "../core/errors.js";
import { toError, ok, err, type Result } from "../core/result.js";
import type { Logger } from "../core/logger.js";

export interface ToolRegistryOptions {
  log: Logger;
  enableCaching?: boolean;
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();
  private readonly log: Logger;
  private readonly cache = new Map<string, unknown>();
  private readonly enableCaching: boolean;

  constructor(opts: ToolRegistryOptions) {
    this.log = opts.log.child("tools");
    this.enableCaching = opts.enableCaching ?? true;
  }

  register<T>(tool: ToolDefinition<T>): void {
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool already registered: ${tool.name}`);
    }
    this.tools.set(tool.name, tool as unknown as ToolDefinition);
    this.log.debug("Tool registered", { name: tool.name, category: tool.category });
  }

  registerAll(tools: ToolDefinition[]): void {
    for (const t of tools) this.register(t);
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()];
  }

  listSchemas(): Array<{ name: string; description: string; inputSchema: JsonSchema; outputSchema: JsonSchema; category: string }> {
    return this.list().map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
      outputSchema: t.outputSchema,
      category: t.category,
    }));
  }

  resolve(name: string): ToolDefinition {
    const tool = this.tools.get(name);
    if (!tool) throw new ToolExecutionError(`Unknown tool: ${name}`);
    return tool;
  }

  async execute(name: string, rawInput: unknown, ctx: ToolContext): Promise<Result<unknown>> {
    const tool = this.resolve(name);
    const inputErrors = validateAgainstSchema(rawInput, tool.inputSchema, `${name}.input`);
    if (inputErrors.length > 0) {
      const message = `Invalid input for tool "${name}": ${inputErrors.join("; ")}`;
      this.log.warn("Tool input validation failed", { tool: name, errors: inputErrors });
      return err(new ToolValidationError(message));
    }

    const input = rawInput as never;
    const cacheKey = this.enableCaching && tool.deterministic ? this.hashKey(name, input) : undefined;

    if (cacheKey && this.cache.has(cacheKey)) {
      this.log.debug("Tool cache hit", { tool: name });
      return ok(this.cache.get(cacheKey));
    }

    try {
      const out = await tool.execute(input, ctx);
      if (!out.ok) return out;
      const outputErrors = validateAgainstSchema(out.value, tool.outputSchema, `${name}.output`);
      if (outputErrors.length > 0) {
        const message = `Invalid output for tool "${name}": ${outputErrors.join("; ")}`;
        this.log.error("Tool output validation failed", { tool: name, errors: outputErrors });
        return err(new ToolExecutionError(message, undefined, false));
      }
      if (cacheKey) this.cache.set(cacheKey, out.value);
      return out;
    } catch (thrown) {
      const e = toError(thrown);
      this.log.error("Tool execution threw", { tool: name, error: e.message });
      return err(new ToolExecutionError(`Tool "${name}" failed: ${e.message}`, e));
    }
  }

  private hashKey(name: string, input: unknown): string {
    try {
      return `${name}:${JSON.stringify(input)}`;
    } catch {
      return `${name}:${Math.random()}`;
    }
  }
}
