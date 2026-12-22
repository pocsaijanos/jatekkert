import { SessionResult } from '../model';

/** Az útvonalak formái. A rajzuk a `path.shapes.ts`-ben van. */
export const PATH_SHAPES = [
  'line',
  'down',
  'slope',
  'hill',
  'swing',
  'step',
  'wave',
  'zigzag',
  'stairs',
  'garland',
  'peaks',
  'uturn',
  'circle',
  'hook',
  'ess',
  'square',
  'triangle',
  'cloud',
  'heart',
  'snake',
  'spiral',
  'loop',
  'loops',
  'eight',
] as const;
export type PathShape = (typeof PATH_SHAPES)[number];

/** Egy konkrét útvonal: a forma, és hogy fejjel lefelé jön-e. */
export interface PathRoute {
  readonly shape: PathShape;
  readonly flipped: boolean;
}

export interface PathLevel {
  readonly level: number;
  /** A kör első útvonala ebből jön: könnyű, már ismert forma. */
  readonly warmup: readonly PathShape[];
  /** A kör többi útvonala ebből jön, ismétlés nélkül. */
  readonly pool: readonly PathShape[];
  /** Az ösvény szélessége pt-ban. A katica mérete ettől független (≥ 60 pt célpont). */
  readonly widthPt: number;
}

export const PATHS_PER_ROUND = 5;

/**
 * Kiinduló értékek, iPad-teszt után hangolandók. Szintről szintre keskenyebb ösvény és összetettebb
 * mozdulat: vonal és ív → irányváltások → zárt formák → kereszteződés (írás-előkészítés).
 */
export const PATH_LEVELS: readonly PathLevel[] = [
  {
    level: 1,
    warmup: ['line', 'down'],
    pool: ['slope', 'hill', 'swing', 'step', 'wave'],
    widthPt: 130,
  },
  {
    level: 2,
    warmup: ['slope', 'hill', 'swing'],
    pool: ['wave', 'zigzag', 'stairs', 'garland', 'peaks', 'uturn'],
    widthPt: 115,
  },
  {
    level: 3,
    warmup: ['wave', 'step', 'peaks'],
    pool: ['zigzag', 'garland', 'uturn', 'circle', 'hook', 'ess', 'square'],
    widthPt: 100,
  },
  {
    level: 4,
    warmup: ['stairs', 'uturn', 'hook'],
    pool: ['circle', 'ess', 'triangle', 'cloud', 'heart', 'snake'],
    widthPt: 90,
  },
  {
    level: 5,
    warmup: ['stairs', 'circle', 'ess'],
    pool: ['heart', 'snake', 'spiral', 'loop', 'loops', 'eight'],
    widthPt: 80,
  },
];
export const PATH_MAX_LEVEL = PATH_LEVELS.length;

/** Melyik forma fordítható fejjel lefelé. A többi mindig úgy jön, ahogy le van írva. */
export const FLIPPABLE: ReadonlySet<PathShape> = new Set<PathShape>([
  'slope',
  'hill',
  'swing',
  'step',
  'wave',
  'zigzag',
  'stairs',
  'garland',
  'uturn',
  'circle',
  'square',
  'snake',
  'spiral',
  'eight',
]);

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
