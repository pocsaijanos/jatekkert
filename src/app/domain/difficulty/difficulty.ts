import { SessionResult } from '../model';

/**
 * Adaptív nehézség egy játékhoz. A `history` időrendben van (a legrégebbi az első),
 * és csak az adott játékos adott játékának köreit tartalmazza.
 */
export interface DifficultyStrategy<TResult extends SessionResult = SessionResult> {
  /** Kezdőszint egy új alkalom elején. */
  start(history: readonly TResult[]): number;
  /** A következő kör szintje a mostani után. */
  next(current: number, history: readonly TResult[]): number;
}
