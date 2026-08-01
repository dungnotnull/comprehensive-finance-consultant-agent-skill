/**
 * Shared message and conversation types.
 *
 * These mirror the OpenAI chat-completion message shape but are provider
 * agnostic. The LLM client is responsible for translating them to a specific
 * provider's wire format.
 */
export type Role = "system" | "user" | "assistant" | "tool";

export interface TextContent {
  type: "text";
  text: string;
}

export interface ToolCallContent {
  type: "tool_call";
  id: string;
  name: string;
  arguments: string;
}

export interface ToolResultContent {
  type: "tool_result";
  toolCallId: string;
  content: string;
}

export type ContentPart = TextContent | ToolCallContent | ToolResultContent;

export interface Message {
  role: Role;
  name?: string;
  content: string;
  toolCalls?: ToolCallContent[];
  toolCallId?: string;
}

export interface ChatRequest {
  messages: Message[];
  /** Override the endpoint's default parameters for this call only. */
  parametersOverride?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    topP?: number;
  };
  /** Structured output / JSON mode hint, honoured when supported. */
  jsonMode?: boolean;
  /** Abort the request if the signal aborts. */
  signal?: AbortSignal;
}

export interface ChatResponse {
  content: string;
  toolCalls?: ToolCallContent[];
  finishReason: "stop" | "length" | "tool_calls" | "content_filter" | "unknown";
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  endpoint: string;
  model: string;
}
