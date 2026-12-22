import { SessionResult } from '../model';
import { IDLE_RESET_MS } from '../parent/session-timer';

/**
 * Adaptív nehézség egy játékhoz (sablonmetódus: a játék csak azt mondja meg, mi a jó és mi a
 * nehéz kör). A `history` időrendben van (a legrégebbi az első).
 * - feljebb: az aktuális szinten két egymást követő jó kör után;
 * - lejjebb: már egy nehéz kör után;
 * - új alkalom elején az elért szintnél eggyel lejjebb, bemelegítésnek. Alkalmon belül nem.
 * A félbehagyott kör nem számít.
 */
export abstract class LevelStrategy<TResult extends SessionResult> {
  constructor(private readonly maxLevel: number) {}

  protected abstract isGood(round: TResult): boolean;
  protected abstract isHard(round: TResult): boolean;

  /** A most induló kör szintje. */
  levelFor(history: readonly TResult[], now: Date): number {
    const last = history.filter((r) => r.completed).at(-1);
    if (!last) return 1;
    const reached = this.next(last.level, history);
    const endedAt = Date.parse(last.startedAt) + last.durationMs;
    const newSession = now.getTime() - endedAt > IDLE_RESET_MS;
    return this.clamp(newSession ? reached - 1 : reached);
  }

  /** Az elért szint a legutóbbi körök után. */
  next(current: number, history: readonly TResult[]): number {
    const done = history.filter((r) => r.completed);
    const last = done.at(-1);
    if (!last || last.level !== current) return this.clamp(current);
    if (this.isHard(last)) return this.clamp(current - 1);
    const lastTwo = done.slice(-2);
    const up = lastTwo.length === 2 && lastTwo.every((r) => r.level === current && this.isGood(r));
    return this.clamp(up ? current + 1 : current);
  }

  private clamp(level: number): number {
    return Math.min(this.maxLevel, Math.max(1, level));
  }
}
