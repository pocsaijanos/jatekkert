import { TestBed } from '@angular/core/testing';
import { MemoryStore, provideMemoryData } from '../data/testing/memory-repositories';
import { pathRound, statueRound } from '../domain/testing/results';
import { RoundService } from './round.service';

function setup() {
  const store = new MemoryStore();
  TestBed.configureTestingModule({ providers: [provideMemoryData(store)] });
  return { store, rounds: TestBed.inject(RoundService) };
}
const at = (iso: string) => new Date(iso);

describe('RoundService', () => {
  it('első alkalommal 1. szint, bemutatóval', async () => {
    const { rounds } = setup();
    expect(await rounds.start('statue')).toEqual({ level: 1, showIntro: true });
  });

  it('két jó kör: a második szintlépésnek számít, és a következő kör már a 2. szinten indul', async () => {
    const { rounds, store } = setup();
    await rounds.complete([statueRound({ startedAt: '2026-12-20T10:00:00.000Z' })]);
    await rounds.complete([statueRound({ startedAt: '2026-12-20T10:02:00.000Z' })]);
    expect(store.sessions.map((s) => s.levelUp)).toEqual([false, true]);
    expect(await rounds.start('statue', at('2026-12-20T10:04:00Z'))).toEqual({
      level: 2,
      showIntro: false,
    });
  });

  it('a játékok szintje független egymástól', async () => {
    const { rounds } = setup();
    await rounds.complete([statueRound()]);
    await rounds.complete([statueRound()]);
    expect((await rounds.start('path')).level).toBe(1);
  });

  it('egy hét szünet után újra jön a bemutató', async () => {
    const { rounds } = setup();
    await rounds.complete([pathRound({ startedAt: '2026-12-20T10:00:00.000Z' })]);
    expect((await rounds.start('path', at('2026-12-26T10:00:00Z'))).showIntro).toBe(false);
    expect((await rounds.start('path', at('2026-12-28T10:00:00Z'))).showIntro).toBe(true);
  });

  it('tárolási hiba nem állítja meg a gyereket', async () => {
    const { rounds, store } = setup();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(store, 'history').mockRejectedValue(new Error('nincs IndexedDB'));
    vi.spyOn(store, 'addAll').mockRejectedValue(new Error('QuotaExceeded'));
    expect(await rounds.start('statue')).toEqual({ level: 1, showIntro: true });
    await expect(rounds.complete([statueRound()])).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it('a mozdulat közös a két közös játékban: a Kukucsban tanult söprés az Almaszüretben is jár', async () => {
    const { rounds, store } = setup();
    const round = (gameId: 'peek-reveal' | 'harvest-shake', day: number, level = 0, hints = 0) => ({
      gameId,
      startedAt: `2026-12-1${day}T10:00:00.000Z`,
      durationMs: 1,
      level,
      completed: true,
      levelUp: false,
      reveals: 12,
      hints,
    });
    await store.addAll([0, 1, 2].map((d) => round('peek-reveal', d)));
    expect(await rounds.gesture()).toBe('tap');
    await store.addAll([3, 4].map((d) => round('harvest-shake', d)));
    expect(await rounds.gesture()).toBe('swipe');
    await store.addAll([round('peek-reveal', 5, 1, 3)]);
    expect(await rounds.gesture()).toBe('tap');
  });
});
