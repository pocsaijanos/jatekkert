import { GESTURES, Gesture } from './peek.types';

/** Ennyi befejezett kör után vált a koppintásról söprésre. */
export const SWIPE_AFTER_SESSIONS = 5;
/** Ha egy söpréses körben ennyiszer kellett segíteni, visszaáll koppintásra. */
export const STRUGGLE_HINTS = 3;

export interface GestureHistoryItem {
  readonly level: number;
  readonly completed: boolean;
  readonly hints?: number;
}

/**
 * A 2 évesnek szint helyett mozdulattípus: koppintás → söprés. A két közös
 * játék ugyanazt a mozdulatot kéri, ezért közös az előzményük.
 * Nincs „bukás”: ha a söprés nehéz, csendben visszaáll koppintásra.
 */
export class GestureProgression {
  next(history: readonly GestureHistoryItem[]): Gesture {
    const done = history.filter((h) => h.completed);
    const last = done.at(-1);
    if (!last) return 'tap';
    const current = Math.min(Math.max(last.level, 0), 1);

    if (current === 1) return (last.hints ?? 0) >= STRUGGLE_HINTS ? 'tap' : 'swipe';

    let streak = 0;
    for (let i = done.length - 1; i >= 0 && done[i]!.level === current; i--) streak++;
    return streak >= SWIPE_AFTER_SESSIONS ? 'swipe' : GESTURES[current]!;
  }
}
