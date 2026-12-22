type Obj = Record<string, unknown>;

/**
 * v1 → v2 egy körre: a profil (`playerId`) kikerült, a közös játék két szerepe külön azonosítót
 * kapott. Null, ha a kör játéka már nem létezik. Az adatbázis és a mentésfájl migrációja is ezt hívja.
 */
export function migrateSessionV1(row: Obj): Obj | null {
  const { playerId: _player, details: _details, ...rest } = row;
  switch (rest['gameId']) {
    case 'statue':
    case 'path':
      return rest;
    case 'peek-feed':
      return { ...rest, gameId: 'reveals' in rest ? 'peek-reveal' : 'peek-respond' };
    default:
      return null;
  }
}

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Mentésfájl-migrációk: a kulcs a forrásverzió, az érték a következő verzióra emel. Új sémánál ide
 * kerül egy lépés. A hibás alakú adatot változatlanul hagyja: azt az import validátora jelzi.
 */
export const BACKUP_MIGRATIONS: Readonly<Record<number, (data: Obj) => Obj>> = {
  1: ({ profiles: _p, world: _w, ...data }) => ({
    ...data,
    schemaVersion: 2,
    sessions: Array.isArray(data['sessions'])
      ? data['sessions'].map((s) => (isObj(s) ? migrateSessionV1(s) : s)).filter((s) => s !== null)
      : data['sessions'],
  }),
};
