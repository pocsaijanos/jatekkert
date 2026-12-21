import { SessionResult } from '../model';

/**
 * Egy mondat a szülőnek, amivel a gyereket dicsérni lehet. Pontszám, százalék és összehasonlítás
 * nincs benne: a mondat azt nevezi meg, amit a gyerek ma jól csinált (a kivárás, a figyelem, a
 * segítés), mert a konkrét, erőfeszítésre utaló dicséret a hasznos. Nincs „rossz” változat:
 * gyengébb körnél is a ténylegesen meglévő erősséget emeli ki.
 */
type Stored = SessionResult & Record<string, unknown>;

const num = (s: Stored, key: string): number | undefined =>
  typeof s[key] === 'number' ? (s[key] as number) : undefined;

export function praiseFor(sessions: readonly SessionResult[]): string {
  const done = (sessions as readonly Stored[]).filter((s) => s.completed);
  if (!done.length) return 'Ma még nem játszott. Holnap is szívesen várja a kert.';

  const statue = done.filter((s) => s.gameId === 'statue');
  const path = done.filter((s) => s.gameId === 'path');
  const peek = done.filter((s) => s.gameId === 'peek-feed');
  const leveledUp = done.some((s) => s.levelUp);
  const reveals = peek.reduce((sum, s) => sum + (num(s, 'reveals') ?? 0), 0);
  const responder = peek.filter((s) => num(s, 'falseAlarmRate') !== undefined);
  const inhibition = [...statue, ...responder];
  const fa = inhibition.map((s) => num(s, 'falseAlarmRate')).filter((x) => x !== undefined);
  const goHit = inhibition.map((s) => num(s, 'goHitRate')).filter((x) => x !== undefined);
  const switched = statue.some((s) => num(s, 'postSwitchAccuracy') !== undefined);

  if (leveledUp)
    return 'Ma egyre ügyesebb volt: türelmesen kivárta, amikor kellett, és gyors volt, amikor lehetett.';
  if (switched && fa.length && avg(fa) <= 0.25)
    return 'Ügyesen észrevette, amikor megfordult a szabály, és ahhoz igazodott.';
  if (fa.length && avg(fa) <= 0.2)
    return 'Szépen kivárta az álmos állatoknál: nem koppintott rájuk.';
  if (goHit.length && avg(goHit) >= 0.8)
    return 'Figyelmesen megetette az éhes állatokat, egyet sem hagyott ki.';
  if (path.length && !inhibition.length) {
    const dev = path.map((s) => num(s, 'meanDeviation')).filter((x) => x !== undefined);
    return dev.length && avg(dev) <= 0.5
      ? 'Óvatosan, az ösvényen maradva vezette haza a katicát.'
      : 'Kitartóan hazavezette a katicát, akkor is, amikor megállt.';
  }
  if (reveals > 0)
    return reveals >= 10
      ? 'Egymás után hívta elő az állatokat a bokorból, és vigyázott a testvérére is.'
      : 'Előhívta az állatokat a bokorból a testvérének: jól segített.';
  if (inhibition.length) return 'Végigjátszotta a kört, és figyelt az állatokra.';
  return 'Végigjátszotta a kört.';
}

function avg(xs: readonly number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
