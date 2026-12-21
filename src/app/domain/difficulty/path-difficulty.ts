import { PATH_MAX_LEVEL, PathResult } from '../path/path.types';
import { DifficultyStrategy } from './difficulty';

export const PATH_UP_MAX_DEVIATION = 0.5;
export const PATH_UP_MAX_STOPS = 3;
export const PATH_DOWN_DEVIATION = 0.9;
export const PATH_DOWN_STOPS = 10;

/**
 * Útvonal: a Szoborral azonos minta.
 * - feljebb: az aktuális szinten két egymást követő körben átlagos eltérés ≤ 0,5 és legfeljebb 3 megállás;
 * - lejjebb: átlagos eltérés > 0,9 vagy legalább 10 megállás, már egy kör után;
 * - kezdés: az utoljára elért szintnél eggyel lejjebb. Csak a befejezett körök számítanak.
 */
export class PathDifficulty implements DifficultyStrategy<PathResult> {
  start(history: readonly PathResult[]): number {
    const done = history.filter((r) => r.completed);
    const last = done.at(-1);
    if (!last) return 1;
    return clamp(this.next(last.level, done) - 1);
  }

  next(current: number, history: readonly PathResult[]): number {
    const done = history.filter((r) => r.completed);
    const last = done.at(-1);
    if (!last || last.level !== current) return clamp(current);
    if (last.meanDeviation > PATH_DOWN_DEVIATION || last.stops >= PATH_DOWN_STOPS)
      return clamp(current - 1);
    const good = (r: PathResult) =>
      r.level === current &&
      r.meanDeviation <= PATH_UP_MAX_DEVIATION &&
      r.stops <= PATH_UP_MAX_STOPS;
    const lastTwo = done.slice(-2);
    if (lastTwo.length === 2 && lastTwo.every(good)) return clamp(current + 1);
    return current;
  }
}

const clamp = (level: number) => Math.min(PATH_MAX_LEVEL, Math.max(1, level));
