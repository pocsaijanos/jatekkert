import { SessionResult } from '../model';

/** A formák nehézségi sorrendben (design.md): egyenes → hullám → cikcakk → kör → spirál → hurok, horog. */
export type PathShape = 'line' | 'wave' | 'zigzag' | 'circle' | 'spiral' | 'loop' | 'hook';

export interface PathLevel {
  readonly level: number;
  /** Egy kör útvonalai (5 db). */
  readonly shapes: readonly PathShape[];
  /** Az ösvény szélessége pt-ban. A katica mérete ettől független (≥ 60 pt célpont). */
  readonly widthPt: number;
}

export const PATHS_PER_ROUND = 5;

/** Kiinduló értékek, iPad-teszt után hangolandók. Az ösvény szintről szintre keskenyebb. */
export const PATH_LEVELS: readonly PathLevel[] = [
  { level: 1, shapes: ['line', 'line', 'wave', 'line', 'wave'], widthPt: 130 },
  { level: 2, shapes: ['line', 'wave', 'zigzag', 'wave', 'zigzag'], widthPt: 115 },
  { level: 3, shapes: ['wave', 'zigzag', 'circle', 'zigzag', 'circle'], widthPt: 100 },
  { level: 4, shapes: ['zigzag', 'circle', 'spiral', 'circle', 'spiral'], widthPt: 90 },
  { level: 5, shapes: ['circle', 'spiral', 'loop', 'hook', 'loop'], widthPt: 80 },
];
export const PATH_MAX_LEVEL = PATH_LEVELS.length;

/** Egy útvonal mérése. */
export interface PathTrace {
  readonly shape: PathShape;
  readonly durationMs: number;
  /** Hányszor állt meg a katica, mert az ujj lecsúszott az útról (vagy felemelte). */
  readonly stops: number;
  /** Átlagos eltérés a középvonaltól, a fél útszélességhez mérve (0 = középen, 1 = az út szélén). */
  readonly meanDeviation: number;
  /** Hányszor fordult vissza (irány). */
  readonly reversals: number;
}

export interface PathMetrics {
  readonly meanDeviation: number;
  readonly stops: number;
  readonly reversals: number;
}

export interface PathResult extends SessionResult, PathMetrics {
  readonly gameId: 'path';
  readonly traces: readonly PathTrace[];
}
