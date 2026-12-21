import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../core/clock';
import { SeededRng } from '../../core/rng';
import { SessionResult } from '../model';
import { checkGate, createGateQuestion } from './parent-gate';
import { praiseFor } from './praise';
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
    expect(playedMinutes([{ durationMs: 90_000 }, { durationMs: 60_000 }])).toBe(3);
    expect(playedMinutes([])).toBe(0);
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

describe('praiseFor', () => {
  const base: SessionResult = {
    gameId: 'statue',
    playerId: 'p',
    startedAt: '2026-12-20T10:00:00Z',
    durationMs: 100_000,
    level: 1,
    completed: true,
    levelUp: false,
  };
  const r = (o: Record<string, unknown>) => ({ ...base, ...o }) as SessionResult;

  it('játék nélkül barátságos mondat', () => {
    expect(praiseFor([])).toMatch(/Holnap/);
    expect(praiseFor([r({ completed: false })])).toMatch(/Holnap/);
  });

  it('szintlépésnél a fejlődést emeli ki', () => {
    expect(praiseFor([r({ levelUp: true })])).toMatch(/ügyesebb/);
  });

  it('kevés téves koppintásnál a kivárást', () => {
    expect(praiseFor([r({ falseAlarmRate: 0.1, goHitRate: 0.5 })])).toMatch(/kivárta/);
  });

  it('sok téves koppintásnál is talál erősséget, nem negatív', () => {
    const s = praiseFor([r({ falseAlarmRate: 0.6, goHitRate: 0.9 })]);
    expect(s).toMatch(/éhes/);
    expect(s).not.toMatch(/nem sikerült|rossz|hib/i);
  });

  it('Útvonalnál a pontos vagy a kitartó vezetést', () => {
    expect(praiseFor([r({ gameId: 'path', meanDeviation: 0.3, stops: 1 })])).toMatch(/ösvényen/);
    expect(praiseFor([r({ gameId: 'path', meanDeviation: 0.8, stops: 6 })])).toMatch(/Kitartóan/);
  });

  it('a húgnál a segítést', () => {
    expect(praiseFor([r({ gameId: 'peek-feed', reveals: 4, hints: 1 })])).toMatch(/segített/);
  });
});
