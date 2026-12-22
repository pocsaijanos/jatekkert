import { Figure, Placement } from '../art/figure';
import { ANIMALS, AnimalKind, BUSH, CARROT, LADYBUG, LADYBUG_HOME } from '../art/figures';
import { landscape } from '../art/landscape';
import { PALETTE } from '../art/palette';

/** A játékok címkéi, ahogy az otthon képernyőn és az URL-ben megjelennek (`/jatek/:slug`). */
export const GAME_SLUGS = ['szobor', 'utvonal', 'kukucs'] as const;
export type GameSlug = (typeof GAME_SLUGS)[number];

export interface CatalogEntry {
  readonly slug: GameSlug;
  /** Csak a képernyőolvasónak: a csempén nincs szöveg. */
  readonly label: string;
  readonly tile: readonly Placement[];
}

export const TILE_VIEWBOX = '0 0 320 300';
const scenery: Placement = {
  figure: landscape({ x: 0, y: 0, width: 320, height: 300 }),
  x: 0,
  y: 0,
};

const animal = (kind: AnimalKind, awake: boolean): Figure => [
  ...ANIMALS[kind].body,
  ...(awake ? ANIMALS[kind].awake : ANIMALS[kind].asleep),
];

const ROAD = 'M50 232 C110 70 170 300 238 172';
const road: Figure = [
  { d: ROAD, stroke: { color: PALETTE.creamShade, width: 52 }, cast: true },
  { d: ROAD, stroke: { color: PALETTE.brown, width: 5 } },
];

/** Új játék: egy bejegyzés itt, és egy gyár a `shell/game-factory.ts`-ben. */
export const GAME_CATALOG: readonly CatalogEntry[] = [
  {
    slug: 'szobor',
    label: 'Szobor',
    tile: [
      scenery,
      { figure: animal('bunny', true), x: 110, y: 246, scale: 0.92 },
      { figure: BUSH, x: 110, y: 284, scale: 0.9 },
      { figure: animal('bear', false), x: 232, y: 258, scale: 0.62 },
    ],
  },
  {
    slug: 'utvonal',
    label: 'Útvonal',
    tile: [
      scenery,
      { figure: road, x: 0, y: 0 },
      { figure: LADYBUG_HOME, x: 244, y: 196, scale: 1 },
      { figure: LADYBUG, x: 68, y: 190, scale: 1.1, rotate: -62 },
    ],
  },
  {
    slug: 'kukucs',
    label: 'Kukucs-Etetés, ketten',
    tile: [
      scenery,
      { figure: animal('hedgehog', true), x: 96, y: 206, scale: 0.8 },
      { figure: BUSH, x: 88, y: 262, scale: 0.72 },
      { figure: animal('bear', true), x: 236, y: 262, scale: 0.88 },
      { figure: CARROT, x: 164, y: 254, scale: 1.1, rotate: 60 },
    ],
  },
];

export const SLEEPING_BEAR = animal('bear', false);
export const AWAKE_BUNNY = animal('bunny', true);
