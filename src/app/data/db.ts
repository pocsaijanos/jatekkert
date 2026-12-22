import Dexie, { Table } from 'dexie';
import { migrateSessionV1 } from '../domain/backup/migrations';
import { StoredSession } from '../domain/results';

/** Prefixelt név, mert a `<user>.github.io` origin közös a többi Pages-projekttel. */
export const DB_NAME = 'jatekkert-v1';

export interface SettingRow {
  key: string;
  value: unknown;
}

/**
 * IndexedDB-séma. Sémaváltozásnál új `version(n)` kell `.upgrade()`-del, a régit nem szabad átírni:
 * az iPaden lévő adat bármelyik korábbi verzióról érkezhet.
 */
export class JatekkertDb extends Dexie {
  // `declare`: a Dexie a konstruktorban tölti ki, egy class field initializer felülírná.
  declare sessions: Table<StoredSession, number>;
  declare settings: Table<SettingRow, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      profiles: 'id',
      sessions: '++id, playerId, gameId, startedAt, [playerId+gameId+startedAt]',
      world: 'key',
      settings: 'key',
    });
    // v2: nincs profil és kert. A körök megmaradnak, így a játékok szintje nem vész el.
    this.version(2)
      .stores({
        profiles: null,
        world: null,
        // A [gameId+startedAt] index a nehézség előzmény-lekérdezéséhez kell (rendezett, limitált).
        sessions: '++id, startedAt, [gameId+startedAt]',
      })
      .upgrade((tx) =>
        tx
          .table('sessions')
          .toCollection()
          .modify((row, ref: { value?: unknown }) => {
            const migrated = migrateSessionV1(row);
            if (migrated) ref.value = migrated;
            else delete ref.value;
          }),
      );
  }
}
