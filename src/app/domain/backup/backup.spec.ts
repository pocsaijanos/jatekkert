import { DataSnapshot } from '../repositories';
import { statueRound } from '../testing/results';
import { BACKUP_SCHEMA_VERSION, parseBackup, toBackup } from './backup';

const AT = '2026-12-20T11:00:00Z';
const snapshot: DataSnapshot = {
  sessions: [{ ...statueRound({ level: 2 }), id: 1 }],
  settings: { soundEnabled: true, sessionLimitMin: 10 },
};
const valid = () => JSON.parse(JSON.stringify(toBackup(snapshot, AT)));
const parse = (o: unknown) => parseBackup(JSON.stringify(o));
const errorsOf = (o: unknown) => {
  const r = parse(o);
  return r.ok ? [] : r.errors;
};

describe('toBackup / parseBackup', () => {
  it('körút: export → import ugyanazt adja vissza', () => {
    expect(parse(valid())).toEqual({ ok: true, backup: toBackup(snapshot, AT) });
  });

  it('nem JSON, más app, újabb vagy hibás verzió', () => {
    expect(parseBackup('{nem json')).toEqual({ ok: false, errors: ['A fájl nem érvényes JSON.'] });
    expect(errorsOf({ ...valid(), app: 'masik' })).toEqual(['Ez nem Játékkert-mentés.']);
    expect(errorsOf({ ...valid(), schemaVersion: 99 })[0]).toContain('újabb verzió');
    expect(errorsOf({ ...valid(), schemaVersion: '1' })).toEqual([
      'Hiányzó vagy hibás schemaVersion.',
    ]);
  });

  it('útvonalas hibaüzenetek, nem áll meg az elsőnél', () => {
    const b = valid();
    b.sessions[0].durationMs = -5;
    b.sessions[0].gameId = 'sakk';
    expect(errorsOf(b)).toEqual([
      'sessions[0].gameId: ismeretlen érték (sakk)',
      'sessions[0].durationMs: tartományon kívül (-5)',
    ]);
  });

  it('hiányzó settings elfogadott, ismeretlen kulcsot nem vesz át', () => {
    const b = valid();
    delete b.settings;
    expect(parse(b)).toMatchObject({ ok: true, backup: { settings: {} } });
    const r = parse({ ...valid(), settings: { sessionLimitMin: 15, hacker: true } });
    expect(r.ok && r.backup.settings).toEqual({ sessionLimitMin: 15 });
  });
});

describe('v1-es mentés (profilokkal és kerttel)', () => {
  const v1 = (sessions: unknown) => ({
    app: 'jatekkert',
    schemaVersion: 1,
    exportedAt: AT,
    profiles: [{ id: 'boy', avatar: 'bear' }],
    world: { schemaVersion: 1, items: [] },
    settings: { soundEnabled: false },
    sessions,
  });
  const old = { ...statueRound(), playerId: 'boy' };

  it('a körök és a beállítások megmaradnak, a profil és a kert kimarad', () => {
    const r = parse(
      v1([
        { ...old, id: 1 },
        { ...old, id: 2, gameId: 'peek-feed', reveals: 12, hints: 0 },
        { ...old, id: 3, gameId: 'peek-feed' },
        { ...old, id: 4, gameId: 'playground' },
      ]),
    );
    if (!r.ok) throw new Error(r.errors.join());
    expect(r.backup.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(r.backup.sessions.map((s) => [s.id, s.gameId])).toEqual([
      [1, 'statue'],
      [2, 'peek-reveal'],
      [3, 'peek-respond'],
    ]);
    expect(r.backup.sessions[0]).not.toHaveProperty('playerId');
    expect(r.backup.settings).toEqual({ soundEnabled: false });
    expect(r.backup).not.toHaveProperty('profiles');
    expect(r.backup).not.toHaveProperty('world');
  });

  it('hibás alakú régi adatot a validátor jelez, nem a migráció borul fel', () => {
    expect(errorsOf(v1('nem lista'))).toEqual(['sessions: lista kell']);
    expect(errorsOf(v1([5]))).toEqual(['sessions[0]: objektum kell']);
  });
});
