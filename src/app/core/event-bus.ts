export type Unsubscribe = () => void;

type Handler<P> = (payload: P) => void;

/**
 * Típusos, szinkron eseménybusz. A `TEvents` egy map: eseménynév → payload-típus.
 * Egy handler hibája nem állítja meg a többit (konzolra kerül), mert egy rossz
 * vizuális effekt miatt nem akadhat el a játékmenet.
 */
export class EventBus<TEvents extends Record<string, unknown>> {
  private readonly handlers = new Map<keyof TEvents, Set<Handler<never>>>();

  on<K extends keyof TEvents>(type: K, handler: Handler<TEvents[K]>): Unsubscribe {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(handler as Handler<never>);
    return () => set.delete(handler as Handler<never>);
  }

  emit<K extends keyof TEvents>(type: K, payload: TEvents[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    // Másolaton iterálunk, hogy a handlerben történő le-/feliratkozás ne zavarja a kört.
    for (const h of [...set]) {
      try {
        (h as Handler<TEvents[K]>)(payload);
      } catch (err) {
        console.error(`EventBus handler hiba (${String(type)})`, err);
      }
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}
