import { StatueResult, STATUE_MAX_LEVEL } from '../statue/statue.types';
import { StatueDifficulty } from './statue-difficulty';

/** Egy kör a megadott pontossággal és téves riasztási rátával. */
const round = (
  level: number,
  accuracy: number,
  falseAlarmRate = 0,
  completed = true,
): StatueResult => ({
  gameId: 'statue',
  playerId: 'boy',
  startedAt: '',
  durationMs: 0,
  level,
  completed,
  levelUp: false,
  trials: [],
  accuracy,
  goHitRate: 1,
  falseAlarmRate,
  medianRtMs: 500,
});

describe('StatueDifficulty.next', () => {
  const d = new StatueDifficulty();

  it('két egymást követő jó kör után feljebb lép', () => {
    expect(d.next(2, [round(2, 0.9), round(2, 0.86, 0.2)])).toBe(3);
  });

  it('egy jó kör még nem elég', () => {
    expect(d.next(2, [round(2, 0.6), round(2, 0.95)])).toBe(2);
  });

  it('a jó körök csak az aktuális szinten számítanak', () => {
    expect(d.next(3, [round(2, 0.95), round(3, 0.95)])).toBe(3);
  });

  it('magas téves riasztásnál nem lép feljebb (nem impulzív koppintással nyer)', () => {
    expect(d.next(2, [round(2, 0.9, 0.25), round(2, 0.9, 0.25)])).toBe(2);
  });

  it('gyenge kör (< 0,6) után már egy kör után visszalép', () => {
    expect(d.next(3, [round(3, 0.55)])).toBe(2);
  });

  it('a határok: 1 alá és a max fölé nem megy', () => {
    expect(d.next(1, [round(1, 0.1)])).toBe(1);
    expect(d.next(STATUE_MAX_LEVEL, [round(STATUE_MAX_LEVEL, 1), round(STATUE_MAX_LEVEL, 1)])).toBe(
      STATUE_MAX_LEVEL,
    );
  });

  it('a félbehagyott kör nem számít', () => {
    expect(d.next(2, [round(2, 0.9), round(2, 0.1, 0, false), round(2, 0.9)])).toBe(3);
    expect(d.next(3, [round(3, 0.1, 0, false)])).toBe(3);
  });

  it('előzmény nélkül marad', () => {
    expect(d.next(2, [])).toBe(2);
  });
});

describe('StatueDifficulty.start', () => {
  const d = new StatueDifficulty();

  it('első alkalom: 1. szint', () => {
    expect(d.start([])).toBe(1);
  });

  it('az utoljára elért szintnél eggyel lejjebb kezd', () => {
    expect(d.start([round(3, 0.7)])).toBe(2);
  });

  it('ha a legutóbbi körökkel szintet lépett, az elért (új) szintnél eggyel lejjebb kezd', () => {
    expect(d.start([round(3, 0.9), round(3, 0.9)])).toBe(3);
  });

  it('1. szint alá nem kezd', () => {
    expect(d.start([round(1, 0.3)])).toBe(1);
  });
});
