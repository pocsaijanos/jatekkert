import type { Rng } from '../../core/rng';
import { LaneCoop } from '../coop/lane-coop';
import { generateStatueTrials } from '../statue/statue.sequence';
import { StatueLevel } from '../statue/statue.types';
import { CoopAnimal, CoopAnimalKind } from './peek.types';

export const PEEK_ANIMALS = 12;

const KINDS: readonly CoopAnimalKind[] = ['bunny', 'bear', 'hedgehog'];

/** Kukucs-Etetés: a bokorból előbújó állat átsétál, a testvér megeteti vagy békén hagyja. */
export class PeekFeedCoop extends LaneCoop<CoopAnimal> {
  constructor(level: StatueLevel, rng: Rng, total = PEEK_ANIMALS) {
    // A Szobor szintjének go-aránya, pillangó és szabálycsere nélkül.
    const plans = generateStatueTrials(
      { ...level, distractorRatio: 0, ruleSwitch: false },
      rng,
      total,
    );
    super(
      plans.map((p, id) => ({
        id,
        kind: rng.pick(KINDS),
        stimulus: p.stimulus === 'go' ? 'go' : 'nogo',
      })),
    );
  }

  /** A próba lezárult (megetette vagy békén hagyta). A mérést a válaszoló modul gyűjti. */
  resolve(): void {
    this.completeCurrent();
  }
}
