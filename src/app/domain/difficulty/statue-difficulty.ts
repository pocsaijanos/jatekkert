import { STATUE_MAX_LEVEL, StatueResult } from '../statue/statue.types';
import { DifficultyStrategy } from './difficulty';

export const STATUE_UP_ACCURACY = 0.85;
export const STATUE_UP_MAX_FALSE_ALARM = 0.2;
export const STATUE_DOWN_ACCURACY = 0.6;

/**
 * Szobor (design.md, Adaptív nehézség):
 * - feljebb: az aktuális szinten két egymást követő körben accuracy ≥ 0,85 és falseAlarmRate ≤ 0,2;
 * - lejjebb: accuracy < 0,6, már egy kör után;
 * - kezdés: az utoljára elért szintnél eggyel lejjebb.
 * A félbehagyott köröket (completed = false) figyelmen kívül hagyja.
 */
export class StatueDifficulty implements DifficultyStrategy<StatueResult> {
  start(history: readonly StatueResult[]): number {
    const done = history.filter((r) => r.completed);
    const last = done.at(-1);
    if (!last) return 1;
    return clamp(this.next(last.level, done) - 1);
  }

  next(current: number, history: readonly StatueResult[]): number {
    const done = history.filter((r) => r.completed);
    const last = done.at(-1);
    if (!last || last.level !== current) return clamp(current);

    if (last.accuracy < STATUE_DOWN_ACCURACY) return clamp(current - 1);

    const lastTwo = done.slice(-2);
    const good = (r: StatueResult) =>
      r.level === current &&
      r.accuracy >= STATUE_UP_ACCURACY &&
      r.falseAlarmRate <= STATUE_UP_MAX_FALSE_ALARM;
    if (lastTwo.length === 2 && lastTwo.every(good)) return clamp(current + 1);

    return current;
  }
}

const clamp = (level: number) => Math.min(STATUE_MAX_LEVEL, Math.max(1, level));
