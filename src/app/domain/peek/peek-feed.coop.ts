import { EventBus } from '../../core/event-bus';
import type { Rng } from '../../core/rng';
import { generateStatueTrials } from '../statue/statue.sequence';
import { StatueLevel, StatueTrial } from '../statue/statue.types';
import { CoopAnimal, CoopAnimalKind } from './peek.types';

export const PEEK_ANIMALS = 12;
/** Ennyi ideig sétál az állat a húg bokrától a báty oldalára (a sáv két fele). */
export const LANE_MS = 2400;
/** Ha a húg ennyi ideig nem koppint, a bokor megmozdul (segítés). */
export const HINT_AFTER_MS = 5000;

/** A közös záró jelenet (az állatok együtt táncolnak a két oldalon) ideje. */
export const COOP_OUTRO_MS = 5000;

export type CoopEvents = {
  revealed: CoopAnimal;
  arrived: CoopAnimal;
  resolved: { animal: CoopAnimal; trial: StatueTrial };
  hint: Record<string, never>;
  /** Minden állat sorra került: záró jelenet, utána `done`. */
  outro: Record<string, never>;
  done: Record<string, never>;
};

const KINDS: readonly CoopAnimalKind[] = ['bunny', 'bear', 'hedgehog'];

/**
 * Kukucs-Etetés közös csővezetéke: revealer → lane → responder.
 * Egyszerre egy állat van úton: amíg a báty nem döntött, a húg bokra csak megrezzen.
 * Tiszta logika (dt-vezérelt), a két modul ezen az objektumon át beszél.
 */
export class PeekFeedCoop {
  readonly events = new EventBus<CoopEvents>();

  private readonly animals: CoopAnimal[];
  private revealedCount = 0;
  private resolvedCount = 0;
  private inFlight: CoopAnimal | null = null;
  private laneLeft = 0;
  private arrived = false;
  private idleMs = 0;
  private hinted = false;
  private hintCount = 0;
  private outroLeft: number | null = null;

  constructor(level: StatueLevel, rng: Rng, total = PEEK_ANIMALS) {
    // A báty a saját Szobor-szintjének go-arányát kapja, pillangó és szabálycsere nélkül.
    const plans = generateStatueTrials(
      { ...level, distractorRatio: 0, ruleSwitch: false },
      rng,
      total,
    );
    this.animals = plans.map((p, id) => ({
      id,
      kind: rng.pick(KINDS),
      stimulus: p.stimulus === 'go' ? 'go' : 'nogo',
    }));
  }

  get total(): number {
    return this.animals.length;
  }

  get reveals(): number {
    return this.revealedCount;
  }

  get hints(): number {
    return this.hintCount;
  }

  get canReveal(): boolean {
    return !this.inFlight && this.revealedCount < this.animals.length;
  }

  get current(): CoopAnimal | null {
    return this.inFlight;
  }

  /** A sáv haladása 0..1: 0–0,5 a húg oldalán, 0,5–1 a báty oldalán. */
  get laneProgress(): number {
    return this.inFlight ? 1 - Math.max(this.laneLeft, 0) / LANE_MS : 0;
  }

  get isDone(): boolean {
    return this.resolvedCount >= this.animals.length;
  }

  reveal(): CoopAnimal | null {
    if (!this.canReveal) return null;
    const animal = this.animals[this.revealedCount++]!;
    this.inFlight = animal;
    this.laneLeft = LANE_MS;
    this.arrived = false;
    this.idleMs = 0;
    this.hinted = false;
    this.events.emit('revealed', animal);
    return animal;
  }

  tick(dtMs: number): void {
    if (this.outroLeft !== null) {
      this.outroLeft -= dtMs;
      if (this.outroLeft > 0) return;
      this.outroLeft = null;
      this.events.emit('done', {});
      return;
    }
    if (this.inFlight && !this.arrived) {
      this.laneLeft -= dtMs;
      if (this.laneLeft <= 0) {
        this.arrived = true;
        this.events.emit('arrived', this.inFlight);
      }
    } else if (this.canReveal) {
      this.idleMs += dtMs;
      if (!this.hinted && this.idleMs >= HINT_AFTER_MS) {
        this.hinted = true;
        this.hintCount++;
        this.events.emit('hint', {});
      }
    }
  }

  /** A báty döntött (megetette vagy békén hagyta). Utána a húg felfedheti a következőt. */
  resolve(trial: StatueTrial): void {
    const animal = this.inFlight;
    if (!animal || !this.arrived) return;
    this.inFlight = null;
    this.resolvedCount++;
    this.idleMs = 0;
    this.hinted = false;
    this.events.emit('resolved', { animal, trial });
    if (this.isDone) {
      this.outroLeft = COOP_OUTRO_MS;
      this.events.emit('outro', {});
    }
  }
}
