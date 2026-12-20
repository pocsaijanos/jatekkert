import { TestBed } from '@angular/core/testing';
import { ID_GENERATOR } from '../core/id';
import { MemoryStore, provideMemoryData } from '../data/testing/memory-repositories';
import { SessionResult } from '../domain/model';
import { SessionService } from './session.service';
import { WorldService } from './world.service';

const result = (
  playerId: string,
  gameId: SessionResult['gameId'] = 'peek-feed',
): SessionResult => ({
  gameId,
  playerId,
  startedAt: '2026-12-20T10:00:00.000Z',
  durationMs: 90_000,
  level: 1,
  completed: true,
  levelUp: false,
});

function setup() {
  let n = 0;
  const store = new MemoryStore();
  TestBed.configureTestingModule({
    providers: [provideMemoryData(store), { provide: ID_GENERATOR, useValue: () => `r${++n}` }],
  });
  return { svc: TestBed.inject(SessionService), world: TestBed.inject(WorldService), store };
}

describe('SessionService.completeRound', () => {
  it('közös kör: két mentett kör, egy közös jutalom a világ lerakatlan elemei között', async () => {
    const { svc, world, store } = setup();
    await world.load();

    const out = await svc.completeRound([result('girl'), result('boy')]);

    expect(out.sessionIds).toEqual([1, 2]);
    expect(store.sessions.map((s) => s.playerId)).toEqual(['girl', 'boy']);
    expect(out.reward).toMatchObject({
      kind: 'animal',
      earnedBy: ['girl', 'boy'],
      earnedFrom: { sessionId: 1 },
    });
    expect(world.state().pendingRewards).toEqual([out.reward]);
  });

  it('szabály nélküli játék: a kör mentődik, jutalom nincs', async () => {
    const { svc, world, store } = setup();
    await world.load();
    const out = await svc.completeRound([result('boy', 'playground')]);
    expect(out.reward).toBeNull();
    expect(store.sessions).toHaveLength(1);
    expect(world.state().pendingRewards).toEqual([]);
  });

  it('egymás utáni körök: a változatok kiszámíthatóan követik egymást', async () => {
    const { svc, world } = setup();
    await world.load();
    const a = await svc.completeRound([result('boy', 'statue')]);
    const b = await svc.completeRound([result('boy', 'statue')]);
    expect([a.reward?.variant, b.reward?.variant]).toEqual(['tulip', 'daisy']);
  });
});
