import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { GameId, PlayerProfile, StoredSession } from '../../domain/model';
import {
  DataSnapshot,
  ProfileRepository,
  SessionRepository,
  SettingKey,
  Settings,
  SettingsRepository,
  SnapshotStore,
  WorldRepository,
} from '../../domain/repositories';
import { WorldState } from '../../domain/world/world.types';
import {
  PROFILE_REPOSITORY,
  SESSION_REPOSITORY,
  SETTINGS_REPOSITORY,
  SNAPSHOT_STORE,
  WORLD_REPOSITORY,
} from '../tokens';

/** Memóriás implementációk szolgáltatás-tesztekhez. A szerződés ugyanaz, mint a Dexie-é. */
export class MemoryStore
  implements
    ProfileRepository,
    SessionRepository,
    WorldRepository,
    SettingsRepository,
    SnapshotStore
{
  profiles = new Map<string, PlayerProfile>();
  sessions: StoredSession[] = [];
  world: WorldState | null = null;
  settings: Partial<Settings> = {};
  private nextId = 1;

  async list() {
    return [...this.profiles.values()].sort((a, b) => a.id.localeCompare(b.id));
  }
  async put(p: PlayerProfile) {
    this.profiles.set(p.id, p);
  }
  async remove(id: string) {
    this.profiles.delete(id);
    this.sessions = this.sessions.filter((s) => s.playerId !== id);
  }

  async add(s: StoredSession) {
    const id = this.nextId++;
    this.sessions.push({ ...s, id });
    return id;
  }
  async history(playerId: string, gameId: GameId, limit = 20) {
    return this.sessions
      .filter((s) => s.playerId === playerId && s.gameId === gameId)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
      .slice(-limit);
  }
  async since(fromIso: string) {
    return this.sessions
      .filter((s) => s.startedAt >= fromIso)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }

  async load() {
    return this.world;
  }
  async save(s: WorldState) {
    this.world = s;
  }

  async get<K extends SettingKey>(key: K) {
    return this.settings[key];
  }
  async set<K extends SettingKey>(key: K, value: Settings[K]) {
    this.settings[key] = value;
  }

  async readAll(): Promise<DataSnapshot> {
    return structuredClone({
      profiles: await this.list(),
      sessions: this.sessions,
      world: this.world,
      settings: this.settings,
    });
  }
  async replaceAll(s: DataSnapshot) {
    const c = structuredClone(s);
    this.profiles = new Map(c.profiles.map((p) => [p.id, p]));
    this.sessions = c.sessions;
    this.world = c.world;
    this.settings = c.settings;
    this.nextId = Math.max(0, ...c.sessions.map((x) => x.id ?? 0)) + 1;
  }
}

export function provideMemoryData(store = new MemoryStore()): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: PROFILE_REPOSITORY, useValue: store },
    { provide: SESSION_REPOSITORY, useValue: store },
    { provide: WORLD_REPOSITORY, useValue: store },
    { provide: SETTINGS_REPOSITORY, useValue: store },
    { provide: SNAPSHOT_STORE, useValue: store },
  ]);
}
