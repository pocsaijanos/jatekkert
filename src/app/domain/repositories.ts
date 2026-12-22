import { GameId } from './model';
import { GameResult, StoredSession } from './results';

/** Szülői beállítások. Új kulcs = új mező itt. */
export interface Settings {
  soundEnabled: boolean;
  /** Egy alkalom kerete percben (a lemenő nap ebből számol). */
  sessionLimitMin: number;
}
export type SettingKey = keyof Settings;

export interface SessionRepository {
  /** Egy kör összes eredménye egy tranzakcióban (közös játéknál kettő). */
  addAll(results: readonly GameResult[]): Promise<void>;
  /** Egy játék legutóbbi `limit` köre, időrendben (a legrégebbi az első). */
  history<G extends GameId>(gameId: G, limit?: number): Promise<StoredSession<G>[]>;
  /** Minden kör, ami `fromIso` óta indult (pl. a mai játékidőhöz), időrendben. */
  since(fromIso: string): Promise<StoredSession[]>;
}

export interface SettingsRepository {
  get<K extends SettingKey>(key: K): Promise<Settings[K] | undefined>;
  set<K extends SettingKey>(key: K, value: Settings[K]): Promise<void>;
}

/** Az egész adatbázis egyben, az exporthoz és az importhoz. */
export interface DataSnapshot {
  sessions: StoredSession[];
  settings: Partial<Settings>;
}

export interface SnapshotStore {
  readAll(): Promise<DataSnapshot>;
  /** Mindent lecserél, egy tranzakcióban: vagy minden sikerül, vagy semmi nem változik. */
  replaceAll(snapshot: DataSnapshot): Promise<void>;
}
