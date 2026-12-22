import { SessionResult } from '../model';
import { StatueMetrics, StatueTrial } from '../statue/statue.types';

export type Gesture = 'tap' | 'swipe' | 'drag';
/** A `SessionResult.level` a húgnál a mozdulat indexe ebben a listában. */
export const GESTURES: readonly Gesture[] = ['tap', 'swipe', 'drag'];

export type CoopAnimalKind = 'bunny' | 'bear' | 'hedgehog';

export interface CoopAnimal {
  readonly id: number;
  readonly kind: CoopAnimalKind;
  /** go: éhes (ébren), nogo: álmos (alszik). A báty a Szobor szabálya szerint dönt. */
  readonly stimulus: 'go' | 'nogo';
}

/** A húg (felfedő) eredménye. */
export interface PeekRevealerResult extends SessionResult {
  readonly gameId: 'peek-reveal';
  readonly reveals: number;
  /** Hányszor kellett a bokornak „segítenie” (5 s tétlenség). */
  readonly hints: number;
}

/** A báty (válaszoló) eredménye: Szobor-metrikák, a reakcióidő az állat megérkezésétől számít. */
export interface PeekResponderResult extends SessionResult, StatueMetrics {
  readonly gameId: 'peek-respond';
  readonly trials: readonly StatueTrial[];
}
