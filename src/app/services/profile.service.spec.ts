import { TestBed } from '@angular/core/testing';
import { ID_GENERATOR } from '../core/id';
import { MemoryStore, provideMemoryData } from '../data/testing/memory-repositories';
import { ProfileService } from './profile.service';

function setup() {
  let n = 0;
  const store = new MemoryStore();
  TestBed.configureTestingModule({
    providers: [provideMemoryData(store), { provide: ID_GENERATOR, useValue: () => `p${++n}` }],
  });
  return { svc: TestBed.inject(ProfileService), store };
}

describe('ProfileService', () => {
  it('létrehozás után a lista frissül', async () => {
    const { svc } = setup();
    const p = await svc.create({ avatar: 'bunny', color: '#f2b8c6', ageBand: 'toddler' });
    expect(p.id).toBe('p1');
    expect(svc.profiles().map((x) => x.avatar)).toEqual(['bunny']);
  });

  it('coopReady csak akkor igaz, ha mindkét korosztályból van profil', async () => {
    const { svc } = setup();
    await svc.create({ avatar: 'bunny', color: '#f2b8c6', ageBand: 'toddler' });
    expect(svc.coopReady()).toBe(false);
    await svc.create({ avatar: 'bear', color: '#9cc3e6', ageBand: 'preschool' });
    expect(svc.coopReady()).toBe(true);
    expect(svc.byAge('preschool').map((p) => p.avatar)).toEqual(['bear']);
  });

  it('törléskor a profil körei is törlődnek', async () => {
    const { svc, store } = setup();
    const p = await svc.create({ avatar: 'fox', color: '#f6d77a', ageBand: 'preschool' });
    await store.add({
      gameId: 'statue',
      playerId: p.id,
      startedAt: 'x',
      durationMs: 0,
      level: 1,
      completed: true,
      levelUp: false,
    });
    await svc.remove(p.id);
    expect(svc.profiles()).toEqual([]);
    expect(store.sessions).toEqual([]);
  });
});
