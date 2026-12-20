import Dexie from 'dexie';
import { GameId, PlayerProfile, StoredSession } from '../domain/model';
import {
  DataSnapshot,
  ProfileRepository,
  SessionRepository,
  SettingKey,
  Settings,
  SettingsRepository,
  SnapshotStore,
  WorldRepository,
} from '../domain/repositories';
import { WorldState } from '../domain/world/world.types';
import { JatekkertDb } from './db';

export class DexieProfileRepository implements ProfileRepository {
  constructor(private readonly db: JatekkertDb) {}

  list(): Promise<PlayerProfile[]> {
    return this.db.profiles.orderBy('id').toArray();
  }

  async put(profile: PlayerProfile): Promise<void> {
    await this.db.profiles.put(profile);
  }

  remove(id: string): Promise<void> {
    return this.db.transaction('rw', this.db.profiles, this.db.sessions, async () => {
      await this.db.sessions.where('playerId').equals(id).delete();
      await this.db.profiles.delete(id);
    });
  }
}

export class DexieSessionRepository implements SessionRepository {
  constructor(private readonly db: JatekkertDb) {}

  add(session: StoredSession): Promise<number> {
    const { id: _ignored, ...row } = session;
    return this.db.sessions.add(row);
  }

  async history(playerId: string, gameId: GameId, limit = 20): Promise<StoredSession[]> {
    const newestFirst = await this.db.sessions
      .where('[playerId+gameId+startedAt]')
      .between([playerId, gameId, Dexie.minKey], [playerId, gameId, Dexie.maxKey])
      .reverse()
      .limit(limit)
      .toArray();
    return newestFirst.reverse();
  }

  since(fromIso: string): Promise<StoredSession[]> {
    return this.db.sessions.where('startedAt').aboveOrEqual(fromIso).sortBy('startedAt');
  }
}

export class DexieWorldRepository implements WorldRepository {
  constructor(private readonly db: JatekkertDb) {}

  async load(): Promise<WorldState | null> {
    return (await this.db.world.get('state'))?.value ?? null;
  }

  async save(state: WorldState): Promise<void> {
    await this.db.world.put({ key: 'state', value: state });
  }
}

export class DexieSettingsRepository implements SettingsRepository {
  constructor(private readonly db: JatekkertDb) {}

  async get<K extends SettingKey>(key: K): Promise<Settings[K] | undefined> {
    return (await this.db.settings.get(key))?.value as Settings[K] | undefined;
  }

  async set<K extends SettingKey>(key: K, value: Settings[K]): Promise<void> {
    await this.db.settings.put({ key, value });
  }
}

export class DexieSnapshotStore implements SnapshotStore {
  constructor(private readonly db: JatekkertDb) {}

  async readAll(): Promise<DataSnapshot> {
    const { profiles, sessions, world, settings } = this.db;
    return this.db.transaction('r', [profiles, sessions, world, settings], async () => ({
      profiles: await profiles.toArray(),
      sessions: await sessions.toArray(),
      world: (await world.get('state'))?.value ?? null,
      settings: Object.fromEntries(
        (await settings.toArray()).map((r) => [r.key, r.value]),
      ) as Partial<Settings>,
    }));
  }

  replaceAll(s: DataSnapshot): Promise<void> {
    const { profiles, sessions, world, settings } = this.db;
    return this.db.transaction('rw', [profiles, sessions, world, settings], async () => {
      await Promise.all([profiles.clear(), sessions.clear(), world.clear(), settings.clear()]);
      await profiles.bulkPut(s.profiles);
      // Az azonosítók megmaradnak, mert a jutalmak earnedFrom.sessionId-je ezekre hivatkozik.
      await sessions.bulkPut(s.sessions);
      if (s.world) await world.put({ key: 'state', value: s.world });
      await settings.bulkPut(Object.entries(s.settings).map(([key, value]) => ({ key, value })));
    });
  }
}
