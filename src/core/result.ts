/**
 * Discriminated Result type for explicit, non-exception error handling across
 * the skill. Agents, tools, and hooks return `Result<T>` so callers can
 * pattern-match on success/failure without try/catch noise.
 */
export type Ok<T> = { ok: true; value: T };
export type Err<E = Error> = { ok: false; error: E };
export type Result<T, E = Error> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

export function err<E = Error>(error: E): Err<E> {
  return { ok: false, error };
}

export function isOk<T, E>(r: Result<T, E>): r is Ok<T> {
  return r.ok;
}

export function isErr<T, E>(r: Result<T, E>): r is Err<E> {
  return !r.ok;
}

/**
 * Wrap an arbitrary thrown value into a normalized {@link Error}. Thrown
 * strings/objects are coerced so logging always has a stack-bearing object.
 */
export function toError(thrown: unknown): Error {
  if (thrown instanceof Error) return thrown;
  if (typeof thrown === "string") return new Error(thrown);
  if (thrown !== null && typeof thrown === "object" && "message" in thrown) {
    return new Error(String((thrown as { message: unknown }).message));
  }
  return new Error(`Non-error thrown: ${JSON.stringify(thrown)}`);
}
