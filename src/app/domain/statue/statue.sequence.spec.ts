import { SeededRng } from '../../core/rng';
import { STATUE_LEVELS, StatueLevel } from './statue.types';
import { bushCountFor, generateStatueTrials, isiFor, maxNonGoRun } from './statue.sequence';

const L = (n: number): StatueLevel => STATUE_LEVELS[n - 1]!;

describe('generateStatueTrials', () => {
  it.each([1, 2, 3, 4])('%i. szint: 20 próba, az arányok pontosak', (lvl) => {
    const level = L(lvl);
    const trials = generateStatueTrials(level, new SeededRng(lvl));
    expect(trials).toHaveLength(20);
    const count = (s: string) => trials.filter((t) => t.stimulus === s).length;
    expect(count('go')).toBe(Math.round(20 * level.goRatio));
    expect(count('distractor')).toBe(Math.round(20 * level.distractorRatio));
    expect(trials.every((t) => t.ruleSet === 'A')).toBe(true);
  });

  it('az első 3 próba mindig go, és legfeljebb 2 no-go jön egymás után (sok seeden)', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const level of STATUE_LEVELS) {
        const trials = generateStatueTrials(level, new SeededRng(seed));
        expect(trials.slice(0, 3).every((t) => t.stimulus === 'go')).toBe(true);
        expect(maxNonGoRun(trials)).toBeLessThanOrEqual(level.maxConsecutiveNoGo);
      }
    }
  });

  it('azonos seed → azonos sorozat (determinisztikus, tesztelhető)', () => {
    expect(generateStatueTrials(L(3), new SeededRng(9))).toEqual(
      generateStatueTrials(L(3), new SeededRng(9)),
    );
  });

  it('szabálycsere (5. szint): az első fele A, a második fele B, a B blokk is go-val indul', () => {
    const trials = generateStatueTrials(L(5), new SeededRng(4));
    expect(trials.slice(0, 10).every((t) => t.ruleSet === 'A')).toBe(true);
    expect(trials.slice(10).every((t) => t.ruleSet === 'B')).toBe(true);
    expect(trials.slice(10, 13).every((t) => t.stimulus === 'go')).toBe(true);
  });
});

describe('isiFor', () => {
  it('az ISI ±jitteren belül marad, és nem konstans (nem lehet ritmusra koppintani)', () => {
    const rng = new SeededRng(1);
    const level = L(1);
    const values = Array.from({ length: 200 }, () => isiFor(level, rng));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(level.isiMs - level.isiJitterMs);
    expect(Math.max(...values)).toBeLessThanOrEqual(level.isiMs + level.isiJitterMs);
    expect(new Set(values.map(Math.round)).size).toBeGreaterThan(50);
  });
});

describe('bushCountFor', () => {
  it('3–5 bokor a szinttel nőve', () => {
    expect(STATUE_LEVELS.map((l) => bushCountFor(l.level))).toEqual([3, 3, 4, 4, 5]);
  });
});
