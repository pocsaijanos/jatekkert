import Dexie, { Table } from 'dexie';
import { PlayerProfile, StoredSession } from '../domain/model';
import { WorldState } from '../domain/world/world.types';

/** Prefixelt név, mert a `<user>.github.io` origin közös a többi Pages-projekttel. */
export const DB_NAME = 'jatekkert-v1';

export interface WorldRow {
  key: 'state';
  value: WorldState;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

/**
 * IndexedDB-séma. Sémaváltozásnál új `version(n)` kell `.upgrade()`-del, a régit nem szabad átírni:
 * a régi mentést soha nem dobjuk el.
 */
export class JatekkertDb extends Dexie {
  // `declare`: a Dexie a konstruktorban tölti ki, egy class field initializer felülírná.
  declare profiles: Table<PlayerProfile, string>;
  declare sessions: Table<StoredSession, number>;
  declare world: Table<WorldRow, string>;
  declare settings: Table<SettingRow, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      profiles: 'id',
      // A [playerId+gameId+startedAt] index a nehézség előzmény-lekérdezéséhez kell (rendezett, limitált).
      sessions: '++id, playerId, gameId, startedAt, [playerId+gameId+startedAt]',
      world: 'key',
      settings: 'key',
    });
  }
}
