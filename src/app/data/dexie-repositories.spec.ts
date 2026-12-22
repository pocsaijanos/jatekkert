import Dexie from 'dexie';
import { DataSnapshot } from '../domain/repositories';
import { pathRound, statueRound } from '../domain/testing/results';
import { JatekkertDb } from './db';
import {
  DexieSessionRepository,
  DexieSettingsRepository,
  DexieSnapshotStore,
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

const at = (time: string) => `2026-12-20T${time}:00Z`;

describe('JatekkertDb', () => {
  it('a DB neve jatekkert- prefixet kap (közös origin)', () => {
    expect(new JatekkertDb().name).toBe('jatekkert-v1');
  });

  it('v1 → v2: a körök és a beállítások megmaradnak, a profil és a kert törlődik', async () => {
    const name = `jatekkert-migration-${n++}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({
      profiles: 'id',
      sessions: '++id, playerId, gameId, startedAt, [playerId+gameId+startedAt]',
      world: 'key',
      settings: 'key',
    });
    await v1.open();
    const old = { ...statueRound({ level: 3 }), playerId: 'boy' };
    await v1.table('profiles').add({ id: 'boy' });
    await v1.table('world').add({ key: 'state', value: {} });
    await v1.table('settings').add({ key: 'sessionLimitMin', value: 15 });
    await v1
      .table('sessions')
      .bulkAdd([
        old,
        { ...old, gameId: 'peek-feed', reveals: 12, hints: 1 },
        { ...old, gameId: 'peek-feed' },
        { ...old, gameId: 'playground' },
      ]);
    v1.close();

    const v2 = new JatekkertDb(name);
    await v2.open();
    expect(v2.tables.map((t) => t.name).sort()).toEqual(['sessions', 'settings']);
    const repo = new DexieSessionRepository(v2);
    expect(await repo.history('statue')).toEqual([{ ...statueRound({ level: 3 }), id: 1 }]);
    expect(await repo.history('peek-reveal')).toHaveLength(1);
    expect(await repo.history('peek-respond')).toHaveLength(1);
    expect(await v2.sessions.count()).toBe(3);
    expect(await new DexieSettingsRepository(v2).get('sessionLimitMin')).toBe(15);
    v2.close();
    await v2.delete();
  });
});

describe('DexieSessionRepository', () => {
  it('history() a játék legutóbbi N köre, időrendben', async () => {
    const repo = new DexieSessionRepository(db);
    await repo.addAll(['10:02', '10:00', '10:01'].map((t) => statueRound({ startedAt: at(t) })));
    await repo.addAll([pathRound({ startedAt: at('10:03') })]);
    expect((await repo.history('statue')).map((s) => s.startedAt)).toEqual(
      ['10:00', '10:01', '10:02'].map(at),
    );
    expect((await repo.history('statue', 2)).map((s) => s.startedAt)).toEqual(
      ['10:01', '10:02'].map(at),
    );
  });

  it('since() az adott időpont óta indult köröket adja, időrendben', async () => {
    const repo = new DexieSessionRepository(db);
    await repo.addAll([
      statueRound({ startedAt: '2026-12-19T23:59:00Z' }),
      pathRound({ startedAt: at('09:00') }),
      statueRound({ startedAt: at('08:00') }),
    ]);
    const s = await repo.since(at('00:00'));
    expect(s.map((x) => x.startedAt)).toEqual([at('08:00'), at('09:00')]);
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
  it('readAll → replaceAll körút', async () => {
    const store = new DexieSnapshotStore(db);
    await new DexieSessionRepository(db).addAll([statueRound()]);
    await new DexieSettingsRepository(db).set('sessionLimitMin', 10);
    const snap = await store.readAll();
    await store.replaceAll({ sessions: [], settings: {} });
    expect(await store.readAll()).toEqual({ sessions: [], settings: {} });
    await store.replaceAll(snap);
    expect(await store.readAll()).toEqual(snap);
  });

  it('ha a felülírás közben hiba van, semmi nem változik (tranzakció)', async () => {
    const store = new DexieSnapshotStore(db);
    await new DexieSessionRepository(db).addAll([statueRound()]);
    const before = await store.readAll();
    // A függvény nem klónozható az IndexedDB-be: a már törölt tábla után bukik el.
    const broken = {
      sessions: [{ ...statueRound(), rossz: () => undefined }],
      settings: {},
    } as unknown as DataSnapshot;
    await expect(store.replaceAll(broken)).rejects.toThrow();
    expect(await store.readAll()).toEqual(before);
  });
});
