import { TestBed } from '@angular/core/testing';
import { MemoryStore, provideMemoryData } from '../data/testing/memory-repositories';
import { StoredSession } from '../domain/model';
import { DifficultyService } from './difficulty.service';

const statue = (startedAt: string, level: number, accuracy: number): StoredSession =>
  ({
    gameId: 'statue',
    playerId: 'boy',
    startedAt,
    durationMs: 0,
    level,
    completed: true,
    levelUp: false,
    trials: [],
    accuracy,
    goHitRate: 1,
    falseAlarmRate: 0,
    medianRtMs: 500,
  }) as StoredSession;

function setup(store = new MemoryStore()) {
  TestBed.configureTestingModule({ providers: [provideMemoryData(store)] });
  return { svc: TestBed.inject(DifficultyService), store };
}

describe('DifficultyService', () => {
  it('előzmény nélkül az 1. szinten kezd', async () => {
    expect(await setup().svc.startLevel('boy', 'statue')).toBe(1);
  });

  it('a tárolt körökből számol: két jó kör után feljebb lép', async () => {
    const { svc, store } = setup();
    await store.add(statue('2026-12-20T10:00:00Z', 2, 0.9));
    await store.add(statue('2026-12-20T10:02:00Z', 2, 0.9));
    expect(await svc.nextLevel('boy', 'statue', 2)).toBe(3);
    expect(await svc.startLevel('boy', 'statue')).toBe(2);
  });

  it('stratégia nélküli játék: 1. szint, és nem vált', async () => {
    const { svc } = setup();
    expect(await svc.startLevel('boy', 'playground')).toBe(1);
    expect(await svc.nextLevel('boy', 'playground', 1)).toBe(1);
  });
});

describe('DifficultyService.nextLevelWith', () => {
  it('a még el nem mentett kört is beszámítja', async () => {
    const { svc, store } = setup();
    await store.add(statue('2026-12-20T10:00:00Z', 2, 0.9));
    expect(await svc.nextLevelWith('boy', 'statue', statue('2026-12-20T10:02:00Z', 2, 0.9))).toBe(
      3,
    );
  });
});
