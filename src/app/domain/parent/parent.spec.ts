import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../core/clock';
import { SeededRng } from '../../core/rng';
import { PathResult } from '../path/path.types';
import { GameResult } from '../results';
import { StatueResult } from '../statue/statue.types';
import { checkGate, createGateQuestion } from './parent-gate';
import { praises } from './praise';
import { IDLE_RESET_MS, SessionTimer, playedMinutes, startOfLocalDay } from './session-timer';

describe('SessionTimer', () => {
  it('az előtérben töltött időt méri, a háttér nem számít', () => {
    const clock = new FakeClock();
    const t = new SessionTimer(clock);
    expect(t.started).toBe(false);
    expect(t.elapsedMs()).toBe(0);
    t.begin();
    clock.advance(60_000);
    t.hide();
    clock.advance(10 * 60_000);
    expect(t.elapsedMs()).toBe(60_000);
    t.show();
    clock.advance(60_000);
    expect(t.elapsedMs()).toBe(120_000);
  });

  it('a nap a keret végére megy le, és ott marad', () => {
    const clock = new FakeClock();
    const t = new SessionTimer(clock);
    t.begin();
    clock.advance(5 * 60_000);
    expect(t.progress(10)).toBeCloseTo(0.5);
    expect(t.isOver(10)).toBe(false);
    clock.advance(6 * 60_000);
    expect(t.progress(10)).toBe(1);
    expect(t.isOver(10)).toBe(true);
  });

  it('hosszú háttér után új alkalom kezdődik', () => {
    const clock = new FakeClock();
    const t = new SessionTimer(clock);
    t.begin();
    clock.advance(9 * 60_000);
    t.hide();
    clock.advance(IDLE_RESET_MS + 1);
    t.show();
    expect(t.started).toBe(false);
    expect(t.elapsedMs()).toBe(0);
  });

  it('a show() hide() nélkül nem csinál semmit', () => {
    const clock = new FakeClock();
    const t = new SessionTimer(clock);
    t.begin();
    clock.advance(1000);
    t.show();
    expect(t.elapsedMs()).toBe(1000);
  });
});

describe('napi idő', () => {
  it('startOfLocalDay a helyi éjfél', () => {
    const d = new Date(2026, 11, 20, 15, 30);
    expect(new Date(startOfLocalDay(d)).getTime()).toBe(new Date(2026, 11, 20).getTime());
  });

  it('playedMinutes összead és kerekít', () => {
    expect(
      playedMinutes([
        { gameId: 'statue', durationMs: 90_000 },
        { gameId: 'path', durationMs: 60_000 },
      ]),
    ).toBe(3);
    expect(playedMinutes([])).toBe(0);
  });

  it('a közös kör ideje egyszer számít, pedig két eredményt ment', () => {
    expect(
      playedMinutes([
        { gameId: 'peek-reveal', durationMs: 120_000 },
        { gameId: 'peek-respond', durationMs: 120_000 },
      ]),
    ).toBe(2);
  });
});

describe('szülői kapu', () => {
  it('két egyjegyű szám, tíz fölötti összeg', () => {
    const rng = new SeededRng(7);
    for (let i = 0; i < 50; i++) {
      const q = createGateQuestion(rng);
      expect(q.a + q.b).toBeGreaterThan(10);
      expect(q.a).toBeLessThan(10);
      expect(q.b).toBeLessThan(10);
    }
  });

  it('csak a pontos összeget fogadja el', () => {
    const q = { a: 7, b: 8 };
    expect(checkGate(q, '15')).toBe(true);
    expect(checkGate(q, ' 15 ')).toBe(true);
    expect(checkGate(q, '14')).toBe(false);
    expect(checkGate(q, '')).toBe(false);
    expect(checkGate(q, '15.0x')).toBe(false);
  });
});

describe('praises', () => {
  const base = { startedAt: '2026-12-20T10:00:00Z', durationMs: 1, level: 1, completed: true };
  const statue = (o: Partial<StatueResult> = {}): StatueResult => ({
    ...base,
    gameId: 'statue',
    levelUp: false,
    trials: [],
    accuracy: 0.8,
    goHitRate: 0.5,
    falseAlarmRate: 0.5,
    medianRtMs: 500,
    ...o,
  });
  const path = (o: Partial<PathResult> = {}): PathResult => ({
    ...base,
    gameId: 'path',
    levelUp: false,
    traces: [],
    meanDeviation: 0.3,
    stops: 0,
    reversals: 0,
    ...o,
  });
  const text = (...s: GameResult[]) => praises(s)[0]?.text;

  it('befejezett kör nélkül nincs mondat', () => {
    expect(praises([])).toEqual([]);
    expect(praises([statue({ completed: false })])).toEqual([]);
  });

  it('játékonként egy mondat', () => {
    expect(praises([path(), statue(), statue()]).map((p) => p.gameId)).toEqual(['statue', 'path']);
  });

  it('a szintlépés dicsérete a játékról szól', () => {
    expect(text(statue({ levelUp: true }))).toMatch(/kivárta/);
    expect(text(path({ levelUp: true }))).toMatch(/katicát/);
  });

  it('gyengébb körnél is erősséget nevez meg, nem negatív', () => {
    expect(text(statue({ falseAlarmRate: 0.1 }))).toMatch(/kivárta/);
    expect(text(statue({ falseAlarmRate: 0.6, goHitRate: 0.9 }))).toMatch(/éhes/);
    expect(text(path({ meanDeviation: 0.8, stops: 6 }))).toMatch(/Kitartóan/);
    for (const s of [statue({ falseAlarmRate: 1, goHitRate: 0 }), path({ meanDeviation: 2 })])
      expect(text(s)).not.toMatch(/nem sikerült|rossz|hib/i);
  });
});
