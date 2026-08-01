/**
 * Provider-agnostic LLM client with retry, backoff, and endpoint failover.
 *
 * The client speaks the OpenAI-compatible `/chat/completions` contract, which
 * the majority of modern providers (OpenAI, Azure OpenAI, local llama.cpp /
 * Ollama with `OPENAI_COMPAT` mode, OpenRouter, etc.) implement. Support for
 * additional native protocols can be added by implementing {@link LlmTransport}.
 *
 * Failure handling:
 *  - Network / 5xx / 429 errors are retried with exponential backoff up to
 *    the endpoint's `maxRetries`.
 *  - 4xx (non-429) errors are treated as non-retryable.
 *  - When the primary endpoint is exhausted, failover endpoints are tried in
 *    order. If all fail and graceful fallback is enabled, the caller receives
 *    a structured {@link LlmCallError}; otherwise the error propagates.
 */
import type { LlmEndpoint, LlmProvider, LlmParameters } from "../config/schema.js";
import type { ChatRequest, ChatResponse, Message } from "../types/messages.js";
import { LlmCallError } from "./errors.js";
import { toError } from "./result.js";
import { Logger } from "./logger.js";

export interface LlmTransport {
  complete(endpoint: LlmEndpoint, request: ChatRequest): Promise<ChatResponse>;
}

/**
 * Default transport implementing the OpenAI-compatible HTTP contract using the
 * global `fetch`. Constructed lazily so tests can inject a mock transport.
 */
export class OpenAiCompatibleTransport implements LlmTransport {
  private readonly log: Logger;

  constructor(log: Logger) {
    this.log = log;
  }

  async complete(endpoint: LlmEndpoint, request: ChatRequest): Promise<ChatResponse> {
    const params = this.mergeParams(endpoint.parameters, request.parametersOverride);
    const apiKey = process.env[endpoint.apiKeyEnv] ?? "";
    if (!apiKey && endpoint.provider !== "local") {
      this.log.warn("LLM API key not set", { env: endpoint.apiKeyEnv, endpoint: endpoint.name });
    }

    const body = this.buildBody(request.messages, params, request.jsonMode);
    const url = `${endpoint.baseUrl.replace(/\/$/, "")}/chat/completions`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), params.timeoutMs);
    if (request.signal) {
      request.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        const err = new LlmCallError(
          `LLM HTTP ${res.status} from ${endpoint.name}: ${text.slice(0, 500)}`,
          undefined,
          endpoint.name,
        );
        (err as LlmCallError & { status: number }).status = res.status;
        throw err;
      }

      const data = (await res.json()) as ChatCompletionPayload;
      return this.mapResponse(data, endpoint, params);
    } finally {
      clearTimeout(timeout);
    }
  }

  private mergeParams(base: LlmParameters, override?: ChatRequest["parametersOverride"]): LlmParameters {
    if (!override) return base;
    return {
      ...base,
      ...(override.model ? { model: override.model } : {}),
      ...(override.temperature !== undefined ? { temperature: override.temperature } : {}),
      ...(override.maxTokens !== undefined ? { maxTokens: override.maxTokens } : {}),
      ...(override.topP !== undefined ? { topP: override.topP } : {}),
    };
  }

  private buildBody(messages: Message[], params: LlmParameters, jsonMode?: boolean): Record<string, unknown> {
    const body: Record<string, unknown> = {
      model: params.model,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
        ...(m.name ? { name: m.name } : {}),
        ...(m.toolCallId ? { tool_call_id: m.toolCallId } : {}),
        ...(m.toolCalls ? { tool_calls: m.toolCalls } : {}),
      })),
      temperature: params.temperature,
      max_tokens: params.maxTokens,
      top_p: params.topP,
      presence_penalty: params.presencePenalty,
      frequency_penalty: params.frequencyPenalty,
    };
    if (jsonMode) {
      body.response_format = { type: "json_object" };
    }
    return body;
  }

  private mapResponse(data: ChatCompletionPayload, endpoint: LlmEndpoint, params: LlmParameters): ChatResponse {
    const choice = data.choices?.[0];
    const content = choice?.message?.content ?? "";
    const toolCalls = choice?.message?.tool_calls?.map((tc) => ({
      type: "tool_call" as const,
      id: tc.id,
      name: tc.function.name,
      arguments: tc.function.arguments,
    }));
    return {
      content,
      toolCalls: toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
      finishReason: (choice?.finish_reason as ChatResponse["finishReason"]) ?? "unknown",
      usage: {
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
        totalTokens: data.usage?.total_tokens ?? 0,
      },
      endpoint: endpoint.name,
      model: params.model,
    };
  }
}

interface ChatCompletionPayload {
  choices?: Array<{
    message?: {
      content?: string;
      tool_calls?: Array<{ id: string; type: string; function: { name: string; arguments: string } }>;
    };
    finish_reason?: string;
  }>;
  usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

/**
 * High-level client that orchestrates retry + failover across one or more
 * endpoints. Designed for graceful degradation: callers can branch on the
 * returned {@link LlmCallError} to render a safe fallback response.
 */
export class LlmClient {
  private readonly endpoints: LlmEndpoint[];
  private readonly transport: LlmTransport;
  private readonly log: Logger;
  private readonly gracefulFallback: boolean;

  constructor(opts: {
    primary: LlmEndpoint;
    failover?: LlmEndpoint[];
    transport?: LlmTransport;
    log: Logger;
    gracefulFallback?: boolean;
  }) {
    this.endpoints = [opts.primary, ...(opts.failover ?? [])];
    this.transport = opts.transport ?? new OpenAiCompatibleTransport(opts.log);
    this.log = opts.log;
    this.gracefulFallback = opts.gracefulFallback ?? true;
  }

  async complete(request: ChatRequest): Promise<ChatResponse> {
    let lastError: LlmCallError | undefined;

    for (const endpoint of this.endpoints) {
      const result = await this.tryEndpoint(endpoint, request);
      if ("ok" in result && result.ok) {
        this.log.debug("LLM call succeeded", {
          endpoint: endpoint.name,
          tokens: result.value.usage.totalTokens,
        });
        return result.value;
      }
      lastError = result.error;
      this.log.warn("LLM endpoint failed, trying next", {
        endpoint: endpoint.name,
        error: lastError.message,
      });
    }

    const fatal = new LlmCallError(
      `All LLM endpoints exhausted. Last error: ${lastError?.message ?? "unknown"}`,
      lastError,
      this.endpoints[this.endpoints.length - 1]?.name,
      this.endpoints.reduce((acc, e) => acc + e.parameters.maxRetries, 0),
    );
    if (this.gracefulFallback) {
      throw fatal;
    }
    throw fatal;
  }

  private async tryEndpoint(
    endpoint: LlmEndpoint,
    request: ChatRequest,
  ): Promise<{ ok: true; value: ChatResponse } | { ok: false; error: LlmCallError }> {
    let attempt = 0;
    const max = endpoint.parameters.maxRetries;
    let lastErr: LlmCallError | undefined;
    while (attempt <= max) {
      attempt += 1;
      try {
        const value = await this.transport.complete(endpoint, request);
        return { ok: true, value };
      } catch (thrown) {
        const e = toError(thrown);
        const status = (e as LlmCallError & { status?: number }).status;
        const retryable = e instanceof LlmCallError ? this.isRetryable(status) : false;
        lastErr = new LlmCallError(e.message, e, endpoint.name, attempt);
        (lastErr as LlmCallError & { status?: number }).status = status;
        if (!retryable || attempt > max) break;
        const backoff = endpoint.parameters.retryBackoffMs * 2 ** (attempt - 1);
        this.log.debug("LLM call retrying", { endpoint: endpoint.name, attempt, backoffMs: backoff });
        await this.sleep(backoff, request.signal);
      }
    }
    return { ok: false, error: lastErr ?? new LlmCallError("Unknown LLM failure", undefined, endpoint.name) };
  }

  private isRetryable(status?: number): boolean {
    if (status === undefined) return true; // network error
    return status === 429 || status >= 500;
  }

  private async sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      const t = setTimeout(resolve, ms);
      signal?.addEventListener(
        "abort",
        () => {
          clearTimeout(t);
          resolve();
        },
        { once: true },
      );
    });
  }
}

export type { LlmProvider, LlmParameters };
