import { SessionResult } from '../model';

export const FRUIT_SHAPES = ['apple', 'pear', 'cherry'] as const;
export type FruitShape = (typeof FRUIT_SHAPES)[number];
export const FRUIT_COLORS = ['coral', 'honey', 'lilac'] as const;
export type FruitColor = (typeof FRUIT_COLORS)[number];

/** Mi szerint kell válogatni. A kosár címkéje ezt mutatja. */
export type SortRule = 'color' | 'shape';

export interface Fruit {
  readonly id: number;
  readonly shape: FruitShape;
  readonly color: FruitColor;
  readonly rule: SortRule;
  /** A helyes kosár sorszáma. */
  readonly basket: number;
}

export interface HarvestLevel {
  readonly level: number;
  readonly baskets: 2 | 3;
  /** A kör szabálya; két elemnél félidőben szabálycsere van. */
  readonly rules: readonly [SortRule] | readonly [SortRule, SortRule];
  /** Igaz: a szín és a forma egymástól független, tehát a másik tulajdonság megtéveszthet. */
  readonly mixed: boolean;
}

/** Kiinduló értékek, iPaden hangolandók. */
export const HARVEST_LEVELS: readonly HarvestLevel[] = [
  { level: 1, baskets: 2, rules: ['color'], mixed: false },
  { level: 2, baskets: 3, rules: ['color'], mixed: false },
  { level: 3, baskets: 2, rules: ['shape'], mixed: true },
  { level: 4, baskets: 3, rules: ['shape'], mixed: true },
  { level: 5, baskets: 2, rules: ['color', 'shape'], mixed: true },
];
export const HARVEST_MAX_LEVEL = HARVEST_LEVELS.length;

/** Egy gyümölcs válogatása. */
export interface SortTrial {
  readonly rule: SortRule;
  /** Hány rossz kosárnál járt előbb (0 = elsőre jó). */
  readonly misses: number;
  /** A megérkezéstől a jó kosárig, játékidőben. */
  readonly timeMs: number;
}

export interface SortMetrics {
  /** Az elsőre jó kosárba tett gyümölcsök aránya. */
  readonly accuracy: number;
  readonly medianMs: number;
  /** Csak szabálycserés körben: elsőre jó arány a csere után. */
  readonly postSwitchAccuracy?: number;
}

/** A fát rázó (bal) oldal eredménye; a `level` a mozdulat indexe, mint a Kukucsnál. */
export interface HarvestShakerResult extends SessionResult {
  readonly gameId: 'harvest-shake';
  readonly reveals: number;
  readonly hints: number;
}

/** A válogató (jobb) oldal eredménye. */
export interface HarvestSorterResult extends SessionResult, SortMetrics {
  readonly gameId: 'harvest-sort';
  readonly trials: readonly SortTrial[];
}
