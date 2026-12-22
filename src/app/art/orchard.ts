import type { FruitColor, FruitShape } from '../domain/harvest/harvest.types';
import { Figure, Layer, circle, ellipse, roundRect } from './figure';
import { PALETTE as C } from './palette';

/**
 * Az Almaszüret figurái. A gyümölcs közepe a (0, 0), a fáé és a kosáré a talppont. A szín mellé
 * minta is jár (sima, pöttyös, csíkos), így színtévesztőnek is egyértelmű, mi hová való.
 */
const paper = (d: string, fill: number): Layer => ({ d, fill, cast: true });
const flat = (d: string, fill: number): Layer => ({ d, fill });

const LEAF_ON_TOP = flat(ellipse(13, -37, 14, 7, -28), C.leafLight);

const SHAPES: Readonly<
  Record<
    FruitShape,
    { readonly d: string; readonly extra: Figure; readonly spots: readonly [number, number][] }
  >
> = {
  apple: {
    d: 'M0 -24 C-14 -36 -40 -28 -38 2 C-36 28 -16 38 0 31 C16 38 36 28 38 2 C40 -28 14 -36 0 -24 Z',
    extra: [LEAF_ON_TOP],
    spots: [
      [-18, -4],
      [4, 14],
      [20, -8],
    ],
  },
  pear: {
    d: 'M0 -40 C12 -40 15 -28 17 -16 C20 -4 34 4 32 20 C30 36 14 40 0 40 C-14 40 -30 36 -32 20 C-34 4 -20 -4 -17 -16 C-15 -28 -12 -40 0 -40 Z',
    extra: [LEAF_ON_TOP],
    spots: [
      [0, -14],
      [-15, 16],
      [14, 20],
    ],
  },
  cherry: {
    d: `${circle(-20, 16, 21)} ${circle(21, 20, 21)}`,
    extra: [
      {
        d: 'M-18 -2 Q-12 -26 8 -40 Q18 -22 20 2',
        stroke: { color: C.leafLight, width: 5 },
      },
    ],
    spots: [
      [-20, 16],
      [21, 20],
    ],
  },
};

const pattern = (color: FruitColor, spots: readonly [number, number][]): Figure => {
  if (color === 'honey') return spots.map(([x, y]) => flat(circle(x, y, 5), C.brown));
  if (color === 'lilac')
    return spots.map(([x, y]) => ({
      d: `M${x - 8} ${y + 5} L${x + 8} ${y - 5}`,
      stroke: { color: C.mouth, width: 5 },
    }));
  return [];
};

export function fruitFigure(shape: FruitShape, color: FruitColor): Figure {
  const s = SHAPES[shape];
  return [paper(s.d, C[color]), ...s.extra, ...pattern(color, s.spots)];
}

/** Kosárcímke „szín” szabálynál: festékfolt, forma nélkül. */
export const colorLabel = (color: FruitColor): Figure => [
  flat(circle(0, 0, 25), C[color]),
  ...pattern(color, [
    [-9, -7],
    [10, -3],
    [-1, 11],
  ]),
];

/** Kosárcímke „forma” szabálynál: egyszínű sziluett, levéllel és szárral együtt. */
export const shapeLabel = (shape: FruitShape): Figure => [
  flat(SHAPES[shape].d, C.cream),
  ...SHAPES[shape].extra.map((l) =>
    l.stroke ? { ...l, stroke: { ...l.stroke, color: C.cream } } : { ...l, fill: C.cream },
  ),
];

/** A kosár hátsó pereme; a gyümölcsök e réteg és a `BASKET_FRONT` közé kerülnek. */
export const BASKET_BACK: Figure = [paper(ellipse(0, -86, 76, 15), C.tanShade)];
export const BASKET_FRONT: Figure = [
  paper('M-76 -88 H76 L62 -10 Q60 0 50 0 H-50 Q-60 0 -62 -10 Z', C.tan),
  paper(roundRect(-82, -96, 164, 18, 9), C.creamShade),
  flat(roundRect(-37, -72, 74, 66, 14), C.ink),
];
/** A címke közepe a kosár talppontjához képest. */
export const BASKET_LABEL_Y = -39;

/** Hol lógnak a gyümölcsök a fán (a talpponthoz képest), a lehullás sorrendjében. */
export const TREE_SPOTS: readonly (readonly [x: number, y: number])[] = [
  [95, -285],
  [-110, -270],
  [28, -365],
  [160, -305],
  [-45, -265],
  [-100, -360],
  [98, -365],
  [25, -280],
  [-160, -310],
  [34, -440],
  [-42, -355],
  [-38, -430],
];

export const TREE: Figure = [
  paper('M-34 0 Q-20 -60 -26 -200 H26 Q20 -60 36 0 Q0 -12 -34 0 Z', C.tanShade),
  paper(circle(-115, -300, 92), C.leaf),
  paper(circle(115, -300, 92), C.leaf),
  paper(circle(0, -395, 104), C.leaf),
  paper(circle(-55, -240, 74), C.leaf),
  paper(circle(60, -240, 74), C.leaf),
  paper(circle(0, -320, 96), C.leafLight),
];

/** Sötét lombfészek a lógó gyümölcs mögött: a világos lombon a gyümölcs különben elveszne. */
export const NEST: Figure = [flat(circle(0, 0, 30), C.action)];

/** Pad a kosarak alatt, a megadott szélességben; a tetejének közepe a (0, 0). */
export const bench = (width: number, height: number): Figure => [
  ...[-1, 1].map((side) =>
    paper(roundRect(side * (width / 2 - 44) - 12, 6, 24, height, 8), C.tanShade),
  ),
  paper(roundRect(-width / 2, 0, width, 22, 9), C.tanShade),
];
