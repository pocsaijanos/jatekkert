import { Figure, Placement } from '../art/figure';
import { ANIMALS, AnimalKind, BUSH, CARROT, LADYBUG, LADYBUG_HOME } from '../art/figures';
import { landscape } from '../art/landscape';
import {
  BASKET_BACK,
  BASKET_FRONT,
  TREE,
  TREE_SPOTS,
  NEST,
  colorLabel,
  fruitFigure,
} from '../art/orchard';
import { PALETTE } from '../art/palette';

/** A játékok címkéi, ahogy az otthon képernyőn és az URL-ben megjelennek (`/jatek/:slug`). */
export const GAME_SLUGS = ['szobor', 'utvonal', 'kukucs', 'szuret'] as const;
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

const CORAL_APPLE = fruitFigure('apple', 'coral');
const HONEY_PEAR = fruitFigure('pear', 'honey');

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
  {
    slug: 'szuret',
    label: 'Almaszüret, ketten',
    tile: [
      scenery,
      { figure: TREE, x: 104, y: 266, scale: 0.46 },
      ...TREE_SPOTS.slice(0, 7).flatMap(([x, y], i) => {
        const at = { x: 104 + x * 0.46, y: 266 + y * 0.46 };
        return [
          { figure: NEST, ...at, scale: 0.52 },
          { figure: i % 2 ? HONEY_PEAR : CORAL_APPLE, ...at, scale: 0.36 },
        ];
      }),
      { figure: BASKET_BACK, x: 238, y: 268, scale: 0.82 },
      { figure: CORAL_APPLE, x: 212, y: 186, scale: 0.72 },
      { figure: CORAL_APPLE, x: 262, y: 184, scale: 0.72 },
      { figure: BASKET_FRONT, x: 238, y: 268, scale: 0.82 },
      { figure: colorLabel('coral'), x: 238, y: 236, scale: 0.82 },
    ],
  },
];

export const SLEEPING_BEAR = animal('bear', false);
export const AWAKE_BUNNY = animal('bunny', true);
