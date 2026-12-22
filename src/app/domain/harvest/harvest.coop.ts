import { EventBus } from '../../core/event-bus';
import type { Rng } from '../../core/rng';
import { LaneCoop } from '../coop/lane-coop';
import { generateFruits } from './harvest.sequence';
import { Fruit, HarvestLevel, SortMetrics, SortRule, SortTrial } from './harvest.types';

export const HARVEST_FRUITS = 12;
/** Szabálycsere: a kosarak kiürülnek, és megfordul a címkéjük. */
export const HARVEST_SWITCH_MS = 3000;
/** Ennyi rossz kosár után a jó kosár megmozdul. */
export const HELP_AFTER_MISSES = 2;
/** Ennyi tétlenség után a kéz megmutatja a húzást. */
export const SORT_HELP_AFTER_MS = 7000;

export type SortEvents = {
  sorted: Fruit;
  /** Másik kosárba való: a gyümölcs visszagurul (hibajelzés nincs). */
  returned: Fruit;
  help: Fruit;
  ruleSwitch: SortRule;
};

/** Almaszüret: a fáról lehulló gyümölcs átgurul, a testvér a jó kosárba húzza. */
export class HarvestCoop extends LaneCoop<Fruit> {
  readonly sorting = new EventBus<SortEvents>();
  readonly trials: SortTrial[] = [];

  private misses = 0;
  private waitedMs = 0;
  private idleSortMs = 0;
  /** A következő megérkezéskor azonnal segítsen (bemutató, szabálycsere után). */
  private demo: boolean;

  constructor(
    readonly level: HarvestLevel,
    rng: Rng,
    opts: { readonly showIntro: boolean; readonly total?: number } = { showIntro: false },
    readonly fruits: readonly Fruit[] = generateFruits(level, rng, opts.total ?? HARVEST_FRUITS),
  ) {
    super(fruits);
    this.demo = opts.showIntro;
    this.events.on('arrived', (fruit) => {
      this.misses = this.waitedMs = this.idleSortMs = 0;
      if (this.demo) this.sorting.emit('help', fruit);
      this.demo = false;
    });
  }

  override tick(dtMs: number): void {
    // A megérkezés képkockája még a gurulásé, a várakozás a következőtől számít.
    const fruit = this.awaiting;
    super.tick(dtMs);
    if (!fruit) return;
    this.waitedMs += dtMs;
    this.idleSortMs += dtMs;
    if (this.idleSortMs < SORT_HELP_AFTER_MS) return;
    this.idleSortMs = 0;
    this.sorting.emit('help', fruit);
  }

  /** A gyerek épp a gyümölccsel foglalkozik: nem kell segíteni. */
  activity(): void {
    this.idleSortMs = 0;
  }

  /** A gyümölcs egy kosárba került. Hamis, ha nem oda való. */
  place(basket: number): boolean {
    const fruit = this.awaiting;
    if (!fruit) return false;
    this.idleSortMs = 0;
    if (basket !== fruit.basket) {
      this.misses++;
      this.sorting.emit('returned', fruit);
      if (this.misses >= HELP_AFTER_MISSES) this.sorting.emit('help', fruit);
      return false;
    }
    this.trials.push({
      rule: fruit.rule,
      misses: this.misses,
      timeMs: Math.round(this.waitedMs),
    });
    this.sorting.emit('sorted', fruit);
    this.completeCurrent();
    const next = this.fruits[this.resolvedTotal];
    if (next && next.rule !== fruit.rule) {
      this.demo = true;
      this.hold(HARVEST_SWITCH_MS);
      this.sorting.emit('ruleSwitch', next.rule);
    }
    return true;
  }
}

const firstTry = (trials: readonly SortTrial[]): number =>
  trials.length ? trials.filter((t) => t.misses === 0).length / trials.length : 0;

export function sortMetrics(trials: readonly SortTrial[]): SortMetrics {
  const times = trials.map((t) => t.timeMs).sort((a, b) => a - b);
  const switched = trials.filter((t) => t.rule !== trials[0]!.rule);
  return {
    accuracy: firstTry(trials),
    medianMs: times[Math.floor(times.length / 2)] ?? 0,
    ...(switched.length ? { postSwitchAccuracy: firstTry(switched) } : {}),
  };
}
