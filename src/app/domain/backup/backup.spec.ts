import { PlayerProfile, StoredSession } from '../model';
import { DataSnapshot } from '../repositories';
import { addPending, initialWorld, placePending } from '../world/world.logic';
import { BACKUP_SCHEMA_VERSION, parseBackup, toBackup } from './backup';

const profile: PlayerProfile = {
  id: 'boy',
  avatar: 'bear',
  color: '#9cc3e6',
  ageBand: 'preschool',
  createdAt: '2026-12-20T10:00:00Z',
};
const session: StoredSession = {
  id: 1,
  gameId: 'statue',
  playerId: 'boy',
  startedAt: '2026-12-20T10:00:00Z',
  durationMs: 100,
  level: 2,
  completed: true,
  levelUp: false,
  details: { anything: true },
};
const world = placePending(
  addPending(initialWorld(), {
    id: 'r1',
    kind: 'flower',
    variant: 'tulip',
    earnedBy: ['boy'],
    earnedFrom: { gameId: 'statue', sessionId: 1 },
  }),
  'r1',
  'meadow',
  0.3,
  0.4,
  '2026-12-20T10:05:00Z',
).state;

const snapshot: DataSnapshot = {
  profiles: [profile],
  sessions: [session],
  world,
  settings: { soundEnabled: true, sessionLimitMin: 10 },
};
const json = (o: unknown) => JSON.stringify(o);
const valid = () => JSON.parse(json(toBackup(snapshot, '2026-12-20T11:00:00Z')));
const errorsOf = (o: unknown) => {
  const r = parseBackup(json(o));
  return r.ok ? [] : r.errors;
};

describe('toBackup / parseBackup', () => {
  it('körút: export → import ugyanazt adja vissza', () => {
    const r = parseBackup(json(toBackup(snapshot, '2026-12-20T11:00:00Z')));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.backup.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
      expect(r.backup.profiles).toEqual(snapshot.profiles);
      expect(r.backup.sessions).toEqual(snapshot.sessions);
      expect(r.backup.world).toEqual(snapshot.world);
      expect(r.backup.settings).toEqual(snapshot.settings);
    }
  });

  it('nem JSON', () => {
    expect(parseBackup('{nem json')).toEqual({ ok: false, errors: ['A fájl nem érvényes JSON.'] });
  });

  it('más app mentése', () => {
    expect(errorsOf({ ...valid(), app: 'masik' })).toEqual(['Ez nem Játékkert-mentés.']);
  });

  it('újabb sémaverzió: nem írjuk felül vele az adatot', () => {
    expect(errorsOf({ ...valid(), schemaVersion: 99 })[0]).toContain('újabb verzió');
  });

  it('hibás sémaverzió', () => {
    expect(errorsOf({ ...valid(), schemaVersion: '1' })).toEqual([
      'Hiányzó vagy hibás schemaVersion.',
    ]);
  });

  it('útvonalas hibaüzenetek, nem áll meg az elsőnél', () => {
    const b = valid();
    b.profiles[0].avatar = 'dragon';
    b.sessions[0].durationMs = -5;
    b.world.items[0].x = 2;
    expect(errorsOf(b)).toEqual([
      'profiles[0].avatar: ismeretlen érték (dragon)',
      'sessions[0].durationMs: tartományon kívül (-5)',
      'world.items[0].x: tartományon kívül (2)',
    ]);
  });

  it('gazdátlan kör (nincs hozzá profil)', () => {
    const b = valid();
    b.sessions[0].playerId = 'ismeretlen';
    expect(errorsOf(b)).toEqual(['sessions[0].playerId: nincs ilyen profil']);
  });

  it('ismétlődő profil-id', () => {
    const b = valid();
    b.profiles.push(b.profiles[0]);
    expect(errorsOf(b)).toContain('profiles: ismétlődő id');
  });

  it('ismeretlen zóna a világban', () => {
    const b = valid();
    b.world.unlockedZones = ['meadow', 'mars'];
    expect(errorsOf(b)).toContain('world.unlockedZones: ismert zónák kellenek, legalább egy');
  });

  it('üres világ (null) és hiányzó settings elfogadott', () => {
    const b = valid();
    b.world = null;
    delete b.settings;
    const r = parseBackup(json(b));
    expect(r.ok && r.backup.world).toBeNull();
    expect(r.ok && r.backup.settings).toEqual({});
  });

  it('ismeretlen beállítás-kulcsot nem vesz át', () => {
    const b = valid();
    b.settings.hacker = true;
    const r = parseBackup(json(b));
    expect(r.ok && r.backup.settings).toEqual({ soundEnabled: true, sessionLimitMin: 10 });
  });
});
