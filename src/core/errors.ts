/**
 * Typed error hierarchy for the Finance Consultant Skill.
 *
 * Every failure path throws a subclass of {@link SkillError} so that the
 * runtime can distinguish retryable transport errors from validation errors
 * and apply the correct fallback strategy.
 */
export class SkillError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown,
    public readonly retryable = false,
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

/** A tool's input failed schema validation. Not retryable. */
export class ToolValidationError extends SkillError {
  constructor(message: string, cause?: unknown) {
    super(message, "TOOL_VALIDATION_ERROR", cause, false);
  }
}

/** A tool handler raised an error during execution. Retryable heuristically. */
export class ToolExecutionError extends SkillError {
  constructor(message: string, cause?: unknown, retryable = true) {
    super(message, "TOOL_EXECUTION_ERROR", cause, retryable);
  }
}

/** An LLM call failed after exhausting retries on every endpoint. */
export class LlmCallError extends SkillError {
  constructor(
    message: string,
    cause?: unknown,
    public readonly endpoint?: string,
    public readonly attemptCount = 0,
  ) {
    super(message, "LLM_CALL_ERROR", cause, true);
  }
}

/** The orchestrator could not route to a known sub-advisor. */
export class RoutingError extends SkillError {
  constructor(message: string, cause?: unknown) {
    super(message, "ROUTING_ERROR", cause, false);
  }
}

/** A hook failed during lifecycle execution. */
export class HookError extends SkillError {
  constructor(message: string, cause?: unknown, retryable = false) {
    super(message, "HOOK_ERROR", cause, retryable);
  }
}

/** The requested skill/agent was not registered. */
export class RegistryError extends SkillError {
  constructor(message: string, cause?: unknown) {
    super(message, "REGISTRY_ERROR", cause, false);
  }
}

/** A user-provided profile/state failed validation. */
export class StateValidationError extends SkillError {
  constructor(message: string, cause?: unknown) {
    super(message, "STATE_VALIDATION_ERROR", cause, false);
  }
}

/** Token/context budget was exceeded and could not be recovered. */
export class ContextBudgetError extends SkillError {
  constructor(message: string, cause?: unknown) {
    super(message, "CONTEXT_BUDGET_ERROR", cause, false);
  }
}
