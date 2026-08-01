/**
 * Minimal typed event emitter used by built-in hooks to publish domain events.
 *
 * Decoupled from the hook system so non-hook callers (e.g. external
 * integrations) can subscribe to the same event stream the skill emits
 * internally.
 */
export type EventListener<T> = (payload: T) => void | Promise<void>;

export class TypedEmitter<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<EventListener<unknown>>>();

  on<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as EventListener<unknown>);
    return () => {
      set?.delete(listener as EventListener<unknown>);
    };
  }

  async emit<K extends keyof Events>(event: K, payload: Events[K]): Promise<void> {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      try {
        await listener(payload as unknown as Record<string, unknown>);
      } catch {
        // Listener errors never break the emission stream.
      }
    }
  }

  listenerCount(event: keyof Events): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  clear(): void {
    this.listeners.clear();
  }
}

