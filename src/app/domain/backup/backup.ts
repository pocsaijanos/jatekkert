import { GAME_IDS } from '../model';
import { DataSnapshot, Settings } from '../repositories';
import { StoredSession } from '../results';
import { BACKUP_MIGRATIONS } from './migrations';

export const BACKUP_SCHEMA_VERSION = 2;
const APP = 'jatekkert';

export interface Backup extends DataSnapshot {
  readonly app: typeof APP;
  readonly schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  readonly exportedAt: string;
}

export type ParseResult =
  | { readonly ok: true; readonly backup: Backup }
  | { readonly ok: false; readonly errors: string[] };

export function toBackup(snapshot: DataSnapshot, exportedAt: string): Backup {
  return { app: APP, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt, ...snapshot };
}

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

function checkSession(c: Checker, v: unknown, path: string): void {
  const o = c.obj(v, path);
  if (!o) return;
  c.num(o, 'id', path, { optional: true, min: 1 });
  c.oneOf(o, 'gameId', GAME_IDS, path);
  c.str(o, 'startedAt', path);
  c.num(o, 'durationMs', path, { min: 0 });
  c.num(o, 'level', path, { min: 0 });
  c.bool(o, 'completed', path);
  c.bool(o, 'levelUp', path);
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
    const step = BACKUP_MIGRATIONS[version];
    if (!step) return { ok: false, errors: [`Nincs migráció a(z) ${version}. verzióról.`] };
    data = step(data);
    version++;
  }

  const c = new Checker();
  c.str(data, 'exportedAt', 'backup');
  const sessions = c.array(data['sessions'], 'sessions');
  sessions.forEach((s, i) => checkSession(c, s, `sessions[${i}]`));
  const settings = checkSettings(c, data['settings'] ?? {});

  if (c.errors.length) return { ok: false, errors: c.errors };
  return {
    ok: true,
    backup: {
      app: APP,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: data['exportedAt'] as string,
      sessions: sessions as StoredSession[],
      settings,
    },
  };
}
