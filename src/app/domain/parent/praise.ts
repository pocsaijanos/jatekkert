import { GameId } from '../model';
import { GameResult, ResultOf } from '../results';
import { StatueMetrics } from '../statue/statue.types';

/**
 * Játékonként egy mondat, amivel a szülő dicsérni tud. Pontszám és százalék nincs benne: azt nevezi
 * meg, amit a gyerek ma jól csinált, mert a konkrét, erőfeszítésre utaló dicséret a hasznos. „Rossz”
 * változat nincs: gyengébb körnél is a ténylegesen meglévő erősséget emeli ki.
 */
export interface Praise {
  readonly gameId: GameId;
  readonly text: string;
}

const avg = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** A kivárás és a figyelem dicsérete; a Szobor és a közös játék válaszoló szerepe is ezt használja. */
function inhibition(rounds: readonly StatueMetrics[]): string {
  if (avg(rounds.map((r) => r.falseAlarmRate)) <= 0.2)
    return 'Szépen kivárta az álmos állatoknál: nem koppintott rájuk.';
  if (avg(rounds.map((r) => r.goHitRate)) >= 0.8)
    return 'Figyelmesen megetette az éhes állatokat, alig hagyott ki egyet.';
  return 'Végigjátszotta a kört, és figyelt az állatokra.';
}

const PRAISE: { readonly [G in GameId]: (rounds: readonly ResultOf<G>[]) => string } = {
  statue: (rounds) => {
    if (rounds.some((r) => r.levelUp))
      return 'Egyre ügyesebb: türelmesen kivárta, amikor kellett, és gyors volt, amikor lehetett.';
    if (rounds.some((r) => (r.postSwitchAccuracy ?? 0) >= 0.75))
      return 'Ügyesen észrevette, amikor megfordult a szabály, és ahhoz igazodott.';
    return inhibition(rounds);
  },
  path: (rounds) => {
    if (rounds.some((r) => r.levelUp))
      return 'Egyre biztosabb a keze: már nehezebb ösvényen is hazavezeti a katicát.';
    return avg(rounds.map((r) => r.meanDeviation)) <= 0.5
      ? 'Óvatosan, az ösvényen maradva vezette haza a katicát.'
      : 'Kitartóan hazavezette a katicát, akkor is, amikor megállt.';
  },
  'peek-reveal': () => 'Egymás után hívta elő az állatokat a bokorból a testvérének: jól segített.',
  'peek-respond': inhibition,
  'harvest-shake': () => 'Ügyesen rázta a fát, és küldte a gyümölcsöket a testvérének.',
  'harvest-sort': (rounds) => {
    if (rounds.some((r) => (r.postSwitchAccuracy ?? 0) >= 0.75))
      return 'Észrevette, hogy megváltoztak a kosarak, és az új szabály szerint válogatott.';
    if (rounds.some((r) => r.levelUp))
      return 'Egyre figyelmesebben válogat: jól megnézi a gyümölcsöt, mielőtt kosárba teszi.';
    return avg(rounds.map((r) => r.accuracy)) >= 0.7
      ? 'Figyelmesen megnézte, melyik gyümölcs melyik kosárba való.'
      : 'Kitartóan válogatott: ha egy gyümölcs visszagurult, újra megpróbálta.';
  },
};

/** A ma befejezett játékok dicsérő mondatai, a játékok állandó sorrendjében. */
export function praises(sessions: readonly GameResult[]): Praise[] {
  const done = sessions.filter((s) => s.completed);
  const of = <G extends GameId>(gameId: G): Praise[] => {
    const rounds = done.filter((s): s is ResultOf<G> => s.gameId === gameId);
    return rounds.length ? [{ gameId, text: PRAISE[gameId](rounds) }] : [];
  };
  return (Object.keys(PRAISE) as GameId[]).flatMap((id) => of(id));
}
