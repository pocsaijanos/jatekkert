import { STATUE_MAX_LEVEL } from '../statue/statue.types';
import { pathRound, statueRound } from '../testing/results';
import { PathDifficulty } from './path-difficulty';
import { StatueDifficulty } from './statue-difficulty';

const statue = (level: number, accuracy = 1, falseAlarmRate = 0, completed = true) =>
  statueRound({ level, accuracy, falseAlarmRate, completed });
const path = (level: number, meanDeviation: number, stops = 0) =>
  pathRound({ level, meanDeviation, stops });

describe('LevelStrategy.next (Szobor)', () => {
  const d = new StatueDifficulty();

  it('két egymást követő jó kör után feljebb lép, egy után nem', () => {
    expect(d.next(2, [statue(2, 0.9)])).toBe(2);
    expect(d.next(2, [statue(2, 0.9), statue(2, 0.86, 0.2)])).toBe(3);
    expect(d.next(2, [statue(2, 0.6), statue(2, 0.95)])).toBe(2);
  });

  it('a jó körök csak az aktuális szinten számítanak', () => {
    expect(d.next(3, [statue(2), statue(3)])).toBe(3);
  });

  it('magas téves riasztásnál nem lép feljebb (impulzív koppintással nem lehet nyerni)', () => {
    expect(d.next(2, [statue(2, 0.9, 0.25), statue(2, 0.9, 0.25)])).toBe(2);
  });

  it('nehéz kör után azonnal lejjebb', () => {
    expect(d.next(3, [statue(3, 0.55)])).toBe(2);
  });

  it('a határokon belül marad, a félbehagyott kör nem számít', () => {
    expect(d.next(1, [statue(1, 0.1)])).toBe(1);
    expect(d.next(STATUE_MAX_LEVEL, [statue(STATUE_MAX_LEVEL), statue(STATUE_MAX_LEVEL)])).toBe(
      STATUE_MAX_LEVEL,
    );
    expect(d.next(3, [statue(3, 0.1, 0, false)])).toBe(3);
  });
});

describe('LevelStrategy.next (Útvonal)', () => {
  const d = new PathDifficulty();

  it('pontos vezetésnél fel, sok megállásnál vagy nagy eltérésnél le', () => {
    expect(d.next(1, [path(1, 0.3), path(1, 0.4, 2)])).toBe(2);
    expect(d.next(3, [path(3, 0.95)])).toBe(2);
    expect(d.next(3, [path(3, 0.4, 10)])).toBe(2);
  });
});

describe('LevelStrategy.levelFor', () => {
  const d = new StatueDifficulty();
  const end = Date.parse('2026-12-20T10:01:30Z'); // a statueRound alapból eddig tart
  const after = (min: number) => new Date(end + min * 60_000);

  it('előzmény nélkül az 1. szint', () => {
    expect(d.levelFor([], after(0))).toBe(1);
  });

  it('alkalmon belül az elért szint, új alkalom elején eggyel lejjebb', () => {
    const history = [statue(3), statue(3)];
    expect(d.levelFor(history, after(1))).toBe(4);
    expect(d.levelFor(history, after(31))).toBe(3);
    expect(d.levelFor([statue(1, 0.7)], after(31))).toBe(1);
  });

  it('hibátlan játékkal végig lehet jutni a szinteken (regresszió: végig az 1. szinten maradt)', () => {
    const history: ReturnType<typeof statueRound>[] = [];
    const levels: number[] = [];
    for (let i = 0; i < 9; i++) {
      const now = new Date(Date.parse('2026-12-20T10:00:00Z') + i * 2 * 60_000);
      const level = d.levelFor(history, now);
      levels.push(level);
      history.push(statueRound({ level, startedAt: now.toISOString() }));
    }
    expect(levels).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5]);
  });
});
