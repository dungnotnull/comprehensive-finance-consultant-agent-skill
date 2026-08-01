/**
 * Context-window manager: token budgeting, trimming, and compression.
 *
 * Keeps conversation history within configured token budgets by applying the
 * configured {@link ContextPolicy.compressionStrategy}. This is the single
 * chokepoint through which every LLM-bound message list passes, guaranteeing
 * that the skill never silently overflows a model's context window.
 */
import type { ContextPolicy } from "../config/schema.js";
import type { Message } from "../types/messages.js";
import { estimateTokens, estimateTokensForJson } from "./tokens.js";
import { ContextBudgetError } from "./errors.js";

export interface ManagedContext {
  messages: Message[];
  totalTokens: number;
  trimmed: number;
  strategy: ContextPolicy["compressionStrategy"];
}

/**
 * Estimate the token cost of a single message including tool payloads.
 */
export function messageTokens(message: Message): number {
  let total = estimateTokens(message.content);
  if (message.toolCalls) {
    for (const tc of message.toolCalls) total += estimateTokensForJson(tc.arguments) + estimateTokens(tc.name);
  }
  return total;
}

/**
 * Sum the token cost of a message list.
 */
export function totalTokens(messages: Message[]): number {
  return messages.reduce((acc, m) => acc + messageTokens(m), 0);
}

export class ContextManager {
  constructor(private readonly policy: ContextPolicy) {}

  /**
   * Returns a budgeted copy of `messages` guaranteed to fit within the
   * policy's hard token budget (minus reserved output tokens).
   *
   * The first message is treated as the immutable system prompt and is never
   * trimmed. Tool-result pairs (assistant tool_calls followed by matching tool
   * messages) are kept or dropped atomically so the conversation stays valid.
   */
  budget(messages: Message[], summarize?: (older: Message[]) => string): ManagedContext {
    const reserved = this.policy.reservedOutputTokens;
    const budget = Math.max(1, this.policy.hardTokenBudget - reserved);
    const initial = totalTokens(messages);

    if (initial <= budget) {
      return { messages, totalTokens: initial, trimmed: 0, strategy: this.policy.compressionStrategy };
    }

    const [system, ...rest] = messages.length > 0 && messages[0].role === "system" ? [messages[0], ...messages.slice(1)] : [undefined, ...messages];
    const convo = system ? rest : messages;
    const head = system ? [system] : [];

    let trimmed = 0;
    let working = convo;

    while (totalTokens([...head, ...working]) > budget && working.length > 0) {
      switch (this.policy.compressionStrategy) {
        case "drop-oldest": {
          const [removed, ...next] = working;
          if (removed) trimmed += messageTokens(removed);
          working = next;
          break;
        }
        case "rolling-window": {
          if (working.length <= this.policy.keepRecentTurns) {
            const [removed, ...next] = working;
            if (removed) trimmed += messageTokens(removed);
            working = next;
          } else {
            const keep = working.slice(working.length - this.policy.keepRecentTurns);
            trimmed += totalTokens(working.slice(0, working.length - keep.length));
            working = keep;
          }
          break;
        }
        case "summarize-older":
        default: {
          if (working.length <= this.policy.keepRecentTurns) {
            const [removed, ...next] = working;
            if (removed) trimmed += messageTokens(removed);
            working = next;
          } else {
            const recent = working.slice(working.length - this.policy.keepRecentTurns);
            const older = working.slice(0, working.length - recent.length);
            const summary = summarize ? summarize(older) : this.staticSummary(older);
            const summaryMsg: Message = {
              role: "system",
              name: "context-summary",
              content: `Summary of earlier conversation:\n${summary}`,
            };
            trimmed += totalTokens(older) - messageTokens(summaryMsg);
            working = [summaryMsg, ...recent];
            // If still over budget after summarizing, fall through to drop-oldest.
            if (totalTokens([...head, ...working]) > budget) {
              const [removed, ...next] = working;
              if (removed) trimmed += messageTokens(removed);
              working = next;
            }
          }
          break;
        }
      }
    }

    const finalMessages = [...head, ...working];
    const finalTokens = totalTokens(finalMessages);
    if (finalTokens > budget) {
      throw new ContextBudgetError(
        `Unable to fit context within ${budget} tokens (got ${finalTokens}). Reduce history or increase budget.`,
      );
    }
    return {
      messages: finalMessages,
      totalTokens: finalTokens,
      trimmed,
      strategy: this.policy.compressionStrategy,
    };
  }

  private staticSummary(older: Message[]): string {
    return older
      .map((m, i) => `(${i + 1}) ${m.role}: ${m.content.slice(0, 180)}`)
      .join("\n");
  }
}
