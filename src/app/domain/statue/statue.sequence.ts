import type { Rng } from '../../core/rng';
import { StatueLevel, StatueStimulus } from './statue.types';

export interface StatueTrialPlan {
  readonly stimulus: StatueStimulus;
  readonly ruleSet: 'A' | 'B';
}

export const STATUE_TRIAL_COUNT = 20;
const LEADING_GO = 3;
const MAX_SHUFFLE_TRIES = 200;

/** A leghosszabb egymást követő nem-go (no-go vagy pillangó) sorozat. */
export function maxNonGoRun(plans: readonly { stimulus: StatueStimulus }[]): number {
  let run = 0;
  let max = 0;
  for (const p of plans) {
    run = p.stimulus === 'go' ? 0 : run + 1;
    max = Math.max(max, run);
  }
  return max;
}

/**
 * Próbasorozat egy körre. Tiszta függvény: azonos szint és seed → azonos sorozat.
 * - az arányok pontosak (go, pillangó, a maradék no-go);
 * - az első 3 próba go (szabálycserénél a B blokk elején is);
 * - legfeljebb `maxConsecutiveNoGo` nem-go jön egymás után.
 */
export function generateStatueTrials(
  level: StatueLevel,
  rng: Rng,
  count = STATUE_TRIAL_COUNT,
): StatueTrialPlan[] {
  if (!level.ruleSwitch) return block(level, rng, count, 'A');
  const half = Math.floor(count / 2);
  return [...block(level, rng, half, 'A'), ...block(level, rng, count - half, 'B')];
}

function block(level: StatueLevel, rng: Rng, n: number, ruleSet: 'A' | 'B'): StatueTrialPlan[] {
  const nGo = Math.round(n * level.goRatio);
  const nDis = Math.round(n * level.distractorRatio);
  const lead = Math.min(LEADING_GO, nGo);
  const rest: StatueStimulus[] = [
    ...Array<StatueStimulus>(nGo - lead).fill('go'),
    ...Array<StatueStimulus>(nDis).fill('distractor'),
    ...Array<StatueStimulus>(n - nGo - nDis).fill('nogo'),
  ];

  let tail = rest;
  for (let i = 0; i < MAX_SHUFFLE_TRIES; i++) {
    const candidate = rng.shuffle(rest);
    // Az előtte álló go-k miatt a blokk eleje mindig 0-s futással indul.
    if (maxNonGoRun(candidate.map((stimulus) => ({ stimulus }))) <= level.maxConsecutiveNoGo) {
      tail = candidate;
      break;
    }
    if (i === MAX_SHUFFLE_TRIES - 1) tail = spread(rest, level.maxConsecutiveNoGo);
  }
  return [...Array<StatueStimulus>(lead).fill('go'), ...tail].map((stimulus) => ({
    stimulus,
    ruleSet,
  }));
}

/** Determinisztikus tartalék: a nem-go-kat egyenletesen szórja a go-k közé. Gyakorlatilag nem fut le. */
function spread(items: readonly StatueStimulus[], maxRun: number): StatueStimulus[] {
  const go = items.filter((s) => s === 'go');
  const other = items.filter((s) => s !== 'go');
  const out: StatueStimulus[] = [];
  while (go.length || other.length) {
    for (let k = 0; k < maxRun && other.length; k++) out.push(other.shift()!);
    if (go.length) out.push(go.shift()!);
  }
  return out;
}

/** ISI ±jitterrel, hogy ne lehessen ritmusra koppintani. */
export function isiFor(level: StatueLevel, rng: Rng): number {
  return level.isiMs + (rng.next() * 2 - 1) * level.isiJitterMs;
}

/** 3–5 bokor: a szinttel nő a térbeli bizonytalanság. */
export function bushCountFor(level: number): number {
  return level <= 2 ? 3 : level <= 4 ? 4 : 5;
}
