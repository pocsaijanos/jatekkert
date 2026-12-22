import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { GameId } from '../../domain/model';
import {
  DataSnapshot,
  SessionRepository,
  SettingKey,
  Settings,
  SettingsRepository,
  SnapshotStore,
} from '../../domain/repositories';
import { GameResult, StoredSession } from '../../domain/results';
import { SESSION_REPOSITORY, SETTINGS_REPOSITORY, SNAPSHOT_STORE } from '../tokens';

/** Memóriás implementáció szolgáltatás-tesztekhez. A szerződés ugyanaz, mint a Dexie-é. */
export class MemoryStore implements SessionRepository, SettingsRepository, SnapshotStore {
  sessions: StoredSession[] = [];
  settings: Partial<Settings> = {};

  async addAll(results: readonly GameResult[]) {
    for (const r of results) this.sessions.push({ ...r, id: this.sessions.length + 1 });
  }
  async history<G extends GameId>(gameId: G, limit = 20) {
    return this.sorted((s) => s.gameId === gameId).slice(-limit) as StoredSession<G>[];
  }
  async since(fromIso: string) {
    return this.sorted((s) => s.startedAt >= fromIso);
  }

  async get<K extends SettingKey>(key: K) {
    return this.settings[key];
  }
  async set<K extends SettingKey>(key: K, value: Settings[K]) {
    this.settings[key] = value;
  }

  async readAll(): Promise<DataSnapshot> {
    return structuredClone({ sessions: this.sessions, settings: this.settings });
  }
  async replaceAll(s: DataSnapshot) {
    Object.assign(this, structuredClone(s));
  }

  private sorted(where: (s: StoredSession) => boolean): StoredSession[] {
    return this.sessions.filter(where).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }
}

export function provideMemoryData(store = new MemoryStore()): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: SESSION_REPOSITORY, useValue: store },
    { provide: SETTINGS_REPOSITORY, useValue: store },
    { provide: SNAPSHOT_STORE, useValue: store },
  ]);
}
