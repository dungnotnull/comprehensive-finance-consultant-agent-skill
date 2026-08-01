/**
 * Zero-dependency, type-preserving deep merge for plain JSON-like objects.
 *
 * Arrays are replaced (not concatenated) because config arrays are typically
 * exhaustive enumerations (e.g. failover endpoints). `null` is treated as a
 * value, not an indicator to remove a key.
 */
export type DeepMerged<T> = T extends object ? { [K in keyof T]: DeepMerged<T[K]> } : T;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function deepMerge<T extends Record<string, unknown>>(base: T, overrides: Partial<T>): T {
  if (overrides === undefined || overrides === null) return base;
  const out: Record<string, unknown> = Array.isArray(base) ? { ...(base as Record<string, unknown>) } : { ...base };
  for (const key of Object.keys(overrides)) {
    const b = (base as Record<string, unknown>)[key];
    const o = (overrides as Record<string, unknown>)[key];
    if (o === undefined) continue;
    if (isPlainObject(b) && isPlainObject(o)) {
      out[key] = deepMerge(b as Record<string, unknown>, o as Record<string, unknown>);
    } else {
      out[key] = o;
    }
  }
  return out as T;
}

