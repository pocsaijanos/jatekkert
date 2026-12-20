import { AVATARS, GameId, PROFILE_COLORS, PlayerProfile, StoredSession } from '../model';
import { DataSnapshot, Settings } from '../repositories';
import { WorldState, ZONE_ORDER, ZoneId } from '../world/world.types';

export const BACKUP_SCHEMA_VERSION = 1;
const APP = 'jatekkert';

export interface BackupV1 extends DataSnapshot {
  readonly app: typeof APP;
  readonly schemaVersion: 1;
  readonly exportedAt: string;
}

export type ParseResult =
  | { readonly ok: true; readonly backup: BackupV1 }
  | { readonly ok: false; readonly errors: string[] };

export function toBackup(snapshot: DataSnapshot, exportedAt: string): BackupV1 {
  return { app: APP, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt, ...snapshot };
}

/**
 * Migrációk: a kulcs a forrásverzió, az érték a következő verzióra emel. Új sémaverziónál ide
 * kerül egy lépés, és az import a régi mentést lépésenként hozza fel. A régi mentést nem dobjuk el.
 */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {};

const GAME_IDS: readonly GameId[] = [
  'statue',
  'peek-feed',
  'path',
  'harvest',
  'gate',
  'playground',
];
const KINDS = ['flower', 'animal', 'path', 'house', 'bridge', 'tree'];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Kis, függőség nélküli validátor. Útvonalas hibaüzeneteket gyűjt, nem áll meg az elsőnél. */
class Checker {
  readonly errors: string[] = [];

  str(o: Obj, k: string, path: string): void {
    if (typeof o[k] !== 'string' || o[k] === '')
      this.errors.push(`${path}.${k}: nem üres szöveg kell`);
  }
  num(
    o: Obj,
    k: string,
    path: string,
    opts: { optional?: boolean; min?: number; max?: number } = {},
  ): void {
    const v = o[k];
    if (v === undefined && opts.optional) return;
    if (typeof v !== 'number' || !Number.isFinite(v))
      return void this.errors.push(`${path}.${k}: szám kell`);
    if ((opts.min !== undefined && v < opts.min) || (opts.max !== undefined && v > opts.max)) {
      this.errors.push(`${path}.${k}: tartományon kívül (${v})`);
    }
  }
  bool(o: Obj, k: string, path: string): void {
    if (typeof o[k] !== 'boolean') this.errors.push(`${path}.${k}: igaz/hamis kell`);
  }
  oneOf(o: Obj, k: string, allowed: readonly unknown[], path: string): void {
    if (!allowed.includes(o[k]))
      this.errors.push(`${path}.${k}: ismeretlen érték (${String(o[k])})`);
  }
  array(v: unknown, path: string): unknown[] {
    if (Array.isArray(v)) return v;
    this.errors.push(`${path}: lista kell`);
    return [];
  }
  obj(v: unknown, path: string): Obj | null {
    if (isObj(v)) return v;
    this.errors.push(`${path}: objektum kell`);
    return null;
  }
}

function checkProfile(c: Checker, v: unknown, path: string): void {
  const o = c.obj(v, path);
  if (!o) return;
  c.str(o, 'id', path);
  c.oneOf(o, 'avatar', AVATARS, path);
  c.oneOf(o, 'color', PROFILE_COLORS, path);
  c.oneOf(o, 'ageBand', ['toddler', 'preschool'], path);
  c.str(o, 'createdAt', path);
}

function checkSession(c: Checker, v: unknown, path: string): void {
  const o = c.obj(v, path);
  if (!o) return;
  c.num(o, 'id', path, { optional: true, min: 1 });
  c.oneOf(o, 'gameId', GAME_IDS, path);
  c.str(o, 'playerId', path);
  c.str(o, 'startedAt', path);
  c.num(o, 'durationMs', path, { min: 0 });
  c.num(o, 'level', path, { min: 0 });
  c.bool(o, 'completed', path);
  c.bool(o, 'levelUp', path);
}

function checkReward(c: Checker, o: Obj, path: string): void {
  c.str(o, 'id', path);
  c.oneOf(o, 'kind', KINDS, path);
  c.str(o, 'variant', path);
  const by = c.array(o['earnedBy'], `${path}.earnedBy`);
  if (by.length === 0 || by.some((x) => typeof x !== 'string'))
    c.errors.push(`${path}.earnedBy: legalább egy playerId kell`);
  const from = c.obj(o['earnedFrom'], `${path}.earnedFrom`);
  if (from) {
    c.oneOf(from, 'gameId', GAME_IDS, `${path}.earnedFrom`);
    c.num(from, 'sessionId', `${path}.earnedFrom`, { min: 0 });
  }
}

function checkWorld(c: Checker, v: unknown): void {
  if (v === null) return;
  const o = c.obj(v, 'world');
  if (!o) return;
  c.oneOf(o, 'schemaVersion', [1], 'world');
  const zones = c.array(o['unlockedZones'], 'world.unlockedZones');
  if (zones.length === 0 || zones.some((z) => !ZONE_ORDER.includes(z as ZoneId))) {
    c.errors.push('world.unlockedZones: ismert zónák kellenek, legalább egy');
  }
  c.array(o['items'], 'world.items').forEach((it, i) => {
    const p = `world.items[${i}]`;
    const io = c.obj(it, p);
    if (!io) return;
    checkReward(c, io, p);
    c.oneOf(io, 'zone', ZONE_ORDER, p);
    c.num(io, 'x', p, { min: 0, max: 1 });
    c.num(io, 'y', p, { min: 0, max: 1 });
    c.str(io, 'placedAt', p);
  });
  c.array(o['pendingRewards'], 'world.pendingRewards').forEach((r, i) => {
    const ro = c.obj(r, `world.pendingRewards[${i}]`);
    if (ro) checkReward(c, ro, `world.pendingRewards[${i}]`);
  });
}

function checkSettings(c: Checker, v: unknown): Partial<Settings> {
  const o = c.obj(v, 'settings');
  if (!o) return {};
  const out: Partial<Settings> = {};
  if (o['soundEnabled'] !== undefined) {
    c.bool(o, 'soundEnabled', 'settings');
    out.soundEnabled = o['soundEnabled'] as boolean;
  }
  if (o['sessionLimitMin'] !== undefined) {
    c.num(o, 'sessionLimitMin', 'settings', { min: 1, max: 120 });
    out.sessionLimitMin = o['sessionLimitMin'] as number;
  }
  return out; // ismeretlen kulcsokat nem veszünk át
}

/** JSON → validált, a jelenlegi sémára migrált mentés. Hibánál semmit nem ír, csak hibalistát ad. */
export function parseBackup(json: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, errors: ['A fájl nem érvényes JSON.'] };
  }
  if (!isObj(raw) || raw['app'] !== APP) return { ok: false, errors: ['Ez nem Játékkert-mentés.'] };

  let data: Obj = raw;
  let version = data['schemaVersion'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, errors: ['Hiányzó vagy hibás schemaVersion.'] };
  }
  if (version > BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      errors: [`A mentés újabb verzióból származik (${version}). Frissítsd az appot.`],
    };
  }
  while (version < BACKUP_SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return { ok: false, errors: [`Nincs migráció a(z) ${version}. verzióról.`] };
    data = step(data);
    version++;
  }

  const c = new Checker();
  c.str(data, 'exportedAt', 'backup');
  const profiles = c.array(data['profiles'], 'profiles');
  profiles.forEach((p, i) => checkProfile(c, p, `profiles[${i}]`));
  const sessions = c.array(data['sessions'], 'sessions');
  sessions.forEach((s, i) => checkSession(c, s, `sessions[${i}]`));
  checkWorld(c, data['world'] ?? null);
  const settings = checkSettings(c, data['settings'] ?? {});

  // Hivatkozási épség: duplikált profil, gazdátlan kör.
  const ids = profiles.filter(isObj).map((p) => p['id']);
  if (new Set(ids).size !== ids.length) c.errors.push('profiles: ismétlődő id');
  sessions.filter(isObj).forEach((s, i) => {
    if (!ids.includes(s['playerId'])) c.errors.push(`sessions[${i}].playerId: nincs ilyen profil`);
  });

  if (c.errors.length) return { ok: false, errors: c.errors };
  return {
    ok: true,
    backup: {
      app: APP,
      schemaVersion: 1,
      exportedAt: data['exportedAt'] as string,
      profiles: profiles as PlayerProfile[],
      sessions: sessions as StoredSession[],
      world: (data['world'] ?? null) as WorldState | null,
      settings,
    },
  };
}
