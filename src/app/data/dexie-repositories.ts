import Dexie from 'dexie';
import { GameId } from '../domain/model';
import {
  DataSnapshot,
  SessionRepository,
  SettingKey,
  Settings,
  SettingsRepository,
  SnapshotStore,
} from '../domain/repositories';
import { GameResult, StoredSession } from '../domain/results';
import { JatekkertDb } from './db';

export class DexieSessionRepository implements SessionRepository {
  constructor(private readonly db: JatekkertDb) {}

  async addAll(results: readonly GameResult[]): Promise<void> {
    await this.db.sessions.bulkAdd([...results]);
  }

  async history<G extends GameId>(gameId: G, limit = 20): Promise<StoredSession<G>[]> {
    const newestFirst = await this.db.sessions
      .where('[gameId+startedAt]')
      .between([gameId, Dexie.minKey], [gameId, Dexie.maxKey])
      .reverse()
      .limit(limit)
      .toArray();
    // Az index csak az adott játék sorait adja, ezt a típusrendszer nem látja.
    return newestFirst.reverse() as StoredSession<G>[];
  }

  since(fromIso: string): Promise<StoredSession[]> {
    return this.db.sessions.where('startedAt').aboveOrEqual(fromIso).sortBy('startedAt');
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
    const { sessions, settings } = this.db;
    return this.db.transaction('r', [sessions, settings], async () => ({
      sessions: await sessions.toArray(),
      settings: Object.fromEntries(
        (await settings.toArray()).map((r) => [r.key, r.value]),
      ) as Partial<Settings>,
    }));
  }

  replaceAll(s: DataSnapshot): Promise<void> {
    const { sessions, settings } = this.db;
    return this.db.transaction('rw', [sessions, settings], async () => {
      await Promise.all([sessions.clear(), settings.clear()]);
      await sessions.bulkPut(s.sessions);
      await settings.bulkPut(Object.entries(s.settings).map(([key, value]) => ({ key, value })));
    });
  }
}
