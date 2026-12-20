import { GameId, PlayerProfile, StoredSession } from './model';
import { WorldState } from './world/world.types';

/** Szülői beállítások. Új kulcs = új mező itt. */
export interface Settings {
  soundEnabled: boolean;
  /** Egy alkalom kerete percben (a lemenő nap ebből számol). */
  sessionLimitMin: number;
}
export type SettingKey = keyof Settings;

export interface ProfileRepository {
  list(): Promise<PlayerProfile[]>;
  put(profile: PlayerProfile): Promise<void>;
  /** A profillal együtt a körei is törlődnek (egy tranzakcióban): gyerekadat ne maradjon árván. */
  remove(id: string): Promise<void>;
}

export interface SessionRepository {
  /** Visszaadja az új kör azonosítóját (a jutalom `earnedFrom.sessionId`-je). */
  add(session: StoredSession): Promise<number>;
  /** Egy játékos egy játékának legutóbbi `limit` köre, időrendben (a legrégebbi az első). */
  history(playerId: string, gameId: GameId, limit?: number): Promise<StoredSession[]>;
  /** Minden kör, ami `fromIso` óta indult (pl. a mai játékidőhöz), időrendben. */
  since(fromIso: string): Promise<StoredSession[]>;
}

export interface WorldRepository {
  load(): Promise<WorldState | null>;
  save(state: WorldState): Promise<void>;
}

export interface SettingsRepository {
  get<K extends SettingKey>(key: K): Promise<Settings[K] | undefined>;
  set<K extends SettingKey>(key: K, value: Settings[K]): Promise<void>;
}

/** Az egész adatbázis egyben, az exporthoz és az importhoz. */
export interface DataSnapshot {
  profiles: PlayerProfile[];
  sessions: StoredSession[];
  world: WorldState | null;
  settings: Partial<Settings>;
}

export interface SnapshotStore {
  readAll(): Promise<DataSnapshot>;
  /** Mindent lecserél, egy tranzakcióban: vagy minden sikerül, vagy semmi nem változik. */
  replaceAll(snapshot: DataSnapshot): Promise<void>;
}
