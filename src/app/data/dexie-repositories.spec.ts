import { PlayerProfile, StoredSession } from '../domain/model';
import { initialWorld } from '../domain/world/world.logic';
import { JatekkertDb } from './db';
import {
  DexieProfileRepository,
  DexieSessionRepository,
  DexieSettingsRepository,
  DexieSnapshotStore,
  DexieWorldRepository,
} from './dexie-repositories';

let n = 0;
let db: JatekkertDb;

beforeEach(async () => {
  db = new JatekkertDb(`jatekkert-test-${n++}`);
  await db.open();
});

afterEach(async () => {
  db.close();
  await db.delete();
});

const profile = (id: string, ageBand: PlayerProfile['ageBand'] = 'preschool'): PlayerProfile => ({
  id,
  avatar: 'bear',
  color: '#9cc3e6',
  ageBand,
  createdAt: '2026-12-20T10:00:00.000Z',
});

const session = (
  playerId: string,
  startedAt: string,
  gameId: StoredSession['gameId'] = 'statue',
): StoredSession => ({
  gameId,
  playerId,
  startedAt,
  durationMs: 1000,
  level: 1,
  completed: true,
  levelUp: false,
});

describe('JatekkertDb', () => {
  it('a DB neve jatekkert- prefixet kap (közös origin)', () => {
    expect(new JatekkertDb().name).toBe('jatekkert-v1');
  });
});

describe('DexieSessionRepository', () => {
  it('add() azonosítót ad, history() időrendben és játékosra/játékra szűrve ad vissza', async () => {
    const repo = new DexieSessionRepository(db);
    const id = await repo.add(session('boy', '2026-12-20T10:02:00Z'));
    await repo.add(session('boy', '2026-12-20T10:01:00Z'));
    await repo.add(session('girl', '2026-12-20T10:00:00Z'));
    await repo.add(session('boy', '2026-12-20T10:03:00Z', 'peek-feed'));

    expect(id).toBeGreaterThan(0);
    const h = await repo.history('boy', 'statue');
    expect(h.map((s) => s.startedAt)).toEqual(['2026-12-20T10:01:00Z', '2026-12-20T10:02:00Z']);
  });

  it('history(limit) a legutóbbi N kört adja, időrendben', async () => {
    const repo = new DexieSessionRepository(db);
    for (let i = 0; i < 5; i++) await repo.add(session('boy', `2026-12-20T10:0${i}:00Z`));
    const h = await repo.history('boy', 'statue', 2);
    expect(h.map((s) => s.startedAt)).toEqual(['2026-12-20T10:03:00Z', '2026-12-20T10:04:00Z']);
  });

  it('since() az adott időpont óta indult köröket adja, időrendben', async () => {
    const repo = new DexieSessionRepository(db);
    await repo.add(session('boy', '2026-12-19T23:59:00Z'));
    await repo.add(session('girl', '2026-12-20T09:00:00Z', 'peek-feed'));
    await repo.add(session('boy', '2026-12-20T08:00:00Z'));
    const s = await repo.since('2026-12-20T00:00:00Z');
    expect(s.map((x) => x.startedAt)).toEqual(['2026-12-20T08:00:00Z', '2026-12-20T09:00:00Z']);
  });

  it('a megadott id-t figyelmen kívül hagyja (az id a DB-é)', async () => {
    const repo = new DexieSessionRepository(db);
    const a = await repo.add({ ...session('boy', 'x'), id: 999 });
    expect(a).not.toBe(999);
  });
});

describe('DexieProfileRepository', () => {
  it('put/list, és a törlés a profil köreit is viszi', async () => {
    const profiles = new DexieProfileRepository(db);
    const sessions = new DexieSessionRepository(db);
    await profiles.put(profile('boy'));
    await profiles.put(profile('girl', 'toddler'));
    await sessions.add(session('boy', '2026-12-20T10:00:00Z'));
    await sessions.add(session('girl', '2026-12-20T10:00:00Z'));

    await profiles.remove('boy');

    expect((await profiles.list()).map((p) => p.id)).toEqual(['girl']);
    expect(await sessions.history('boy', 'statue')).toEqual([]);
    expect(await sessions.history('girl', 'statue')).toHaveLength(1);
  });
});

describe('DexieWorldRepository', () => {
  it('üres DB-n null, mentés után visszaolvasható', async () => {
    const repo = new DexieWorldRepository(db);
    expect(await repo.load()).toBeNull();
    await repo.save(initialWorld());
    expect(await repo.load()).toEqual(initialWorld());
  });
});

describe('DexieSettingsRepository', () => {
  it('típusos kulcs-érték', async () => {
    const repo = new DexieSettingsRepository(db);
    expect(await repo.get('soundEnabled')).toBeUndefined();
    await repo.set('soundEnabled', false);
    expect(await repo.get('soundEnabled')).toBe(false);
  });
});

describe('DexieSnapshotStore', () => {
  it('readAll → replaceAll körút: minden adat és session-id megmarad', async () => {
    const store = new DexieSnapshotStore(db);
    await new DexieProfileRepository(db).put(profile('boy'));
    const sid = await new DexieSessionRepository(db).add(session('boy', '2026-12-20T10:00:00Z'));
    await new DexieWorldRepository(db).save(initialWorld());
    await new DexieSettingsRepository(db).set('sessionLimitMin', 10);

    const snap = await store.readAll();
    await store.replaceAll({ profiles: [], sessions: [], world: null, settings: {} });
    expect((await store.readAll()).profiles).toEqual([]);

    await store.replaceAll(snap);
    const back = await store.readAll();
    expect(back).toEqual(snap);
    expect(back.sessions[0]!.id).toBe(sid);
    expect(back.settings).toEqual({ sessionLimitMin: 10 });
  });

  it('ha a felülírás közben hiba van, semmi nem változik (tranzakció)', async () => {
    const store = new DexieSnapshotStore(db);
    await new DexieProfileRepository(db).put(profile('boy'));
    const before = await store.readAll();

    const broken = {
      profiles: [{ ...profile('x'), id: undefined as unknown as string }],
      sessions: [],
      world: null,
      settings: {},
    };
    await expect(store.replaceAll(broken)).rejects.toThrow();

    expect(await store.readAll()).toEqual(before);
  });
});
