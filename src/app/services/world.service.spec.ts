import { TestBed } from '@angular/core/testing';
import { MemoryStore, provideMemoryData } from '../data/testing/memory-repositories';
import { WorldError, initialWorld } from '../domain/world/world.logic';
import { PendingReward } from '../domain/world/world.types';
import { WorldService } from './world.service';

const reward = (id: string): PendingReward => ({
  id,
  kind: 'flower',
  variant: 'tulip',
  earnedBy: ['boy'],
  earnedFrom: { gameId: 'statue', sessionId: 1 },
});

function setup(store = new MemoryStore()) {
  TestBed.configureTestingModule({ providers: [provideMemoryData(store)] });
  return { svc: TestBed.inject(WorldService), store };
}

describe('WorldService', () => {
  it('üres tárolóból a kezdőállapot töltődik be', async () => {
    const { svc } = setup();
    await svc.load();
    expect(svc.state()).toEqual(initialWorld());
  });

  it('a jutalom mentődik, és a signal a mentett állapotot mutatja', async () => {
    const { svc, store } = setup();
    await svc.load();
    await svc.addPendingFrom(() => reward('a'));
    expect(svc.state().pendingRewards.map((r) => r.id)).toEqual(['a']);
    expect(store.world?.pendingRewards.map((r) => r.id)).toEqual(['a']);
  });

  it('a lerakatlan jutalom megmarad a következő indításig', async () => {
    const store = new MemoryStore();
    const first = setup(store).svc;
    await first.load();
    await first.addPendingFrom(() => reward('a'));

    TestBed.resetTestingModule();
    const second = setup(store).svc;
    await second.load();
    expect(second.state().pendingRewards.map((r) => r.id)).toEqual(['a']);
  });

  it('párhuzamos hívások sorosítva futnak: a builder mindig a friss állapotot látja', async () => {
    const { svc } = setup();
    await svc.load();
    const seen: number[] = [];
    await Promise.all(
      ['a', 'b', 'c'].map((id) =>
        svc.addPendingFrom((s) => {
          seen.push(s.pendingRewards.length);
          return reward(id);
        }),
      ),
    );
    expect(seen).toEqual([0, 1, 2]);
    expect(svc.state().pendingRewards).toHaveLength(3);
  });

  it('hibás művelet után az állapot nem változik, és a lánc tovább működik', async () => {
    const { svc } = setup();
    await svc.load();
    await expect(svc.place('nincs', 'meadow', 0.5, 0.5)).rejects.toThrow(WorldError);
    await svc.addPendingFrom(() => reward('a'));
    expect(await svc.place('a', 'meadow', 0.5, 0.5)).toBeNull();
    expect(svc.state().items).toHaveLength(1);
  });

  it('ha a mentés elbukik, a signal nem változik', async () => {
    const { svc, store } = setup();
    await svc.load();
    vi.spyOn(store, 'save').mockRejectedValueOnce(new Error('QuotaExceeded'));
    await expect(svc.addPendingFrom(() => reward('a'))).rejects.toThrow('QuotaExceeded');
    expect(svc.state().pendingRewards).toEqual([]);
  });
});
