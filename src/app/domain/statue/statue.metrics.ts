import { StatueMetrics, StatueTrial } from './statue.types';

const isCorrect = (t: StatueTrial) =>
  t.stimulus === 'go' ? t.response === 'tap' : t.response === 'none';
/** Koppintás és anticipáció is választ jelent: a gyerek nem tartotta vissza. */
const responded = (t: StatueTrial) => t.response !== 'none';
const rate = (n: number, d: number) => (d === 0 ? 0 : n / d);

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** A Szobor összes körszintű mérőszáma egy helyen, a próbákból számolva (a gyakorló próbák nélkül). */
export function statueMetrics(trials: readonly StatueTrial[]): StatueMetrics {
  const go = trials.filter((t) => t.stimulus === 'go');
  const nogo = trials.filter((t) => t.stimulus === 'nogo');
  const distractor = trials.filter((t) => t.stimulus === 'distractor');
  const post = trials.filter((t) => t.ruleSet === 'B');

  return {
    accuracy: rate(trials.filter(isCorrect).length, trials.length),
    goHitRate: rate(go.filter((t) => t.response === 'tap').length, go.length),
    falseAlarmRate: rate(nogo.filter(responded).length, nogo.length),
    ...(distractor.length
      ? { distractorTapRate: rate(distractor.filter(responded).length, distractor.length) }
      : {}),
    medianRtMs: median(
      go.filter((t) => t.response === 'tap' && t.rtMs !== undefined).map((t) => t.rtMs!),
    ),
    ...(post.length
      ? { postSwitchAccuracy: rate(post.filter(isCorrect).length, post.length) }
      : {}),
  };
}
