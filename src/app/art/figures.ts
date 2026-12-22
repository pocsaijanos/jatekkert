import { Figure, Layer, circle, ellipse, polygon, roundRect, spikes } from './figure';
import { PALETTE as C } from './palette';

/**
 * A figurák. A talppont a (0, 0), felfelé nőnek. Az állatok sziluettben is különböznek
 * (hosszú fül, kerek fül, tüskék), nem csak színben.
 */
export type AnimalKind = 'bunny' | 'bear' | 'hedgehog';

export interface AnimalArt {
  readonly body: Figure;
  readonly awake: Figure;
  readonly asleep: Figure;
  /** A találati kör a talpponthoz képest (≥ 60 pt, bőkezűen). */
  readonly hit: { readonly x: number; readonly y: number; readonly r: number };
}

const paper = (d: string, fill: number): Layer => ({ d, fill, cast: true });
const flat = (d: string, fill: number): Layer => ({ d, fill });

function face(
  cx: number,
  eyeY: number,
  dx: number,
  mouthY: number,
): Pick<AnimalArt, 'awake' | 'asleep'> {
  const eyes = [cx - dx, cx + dx];
  const line = (d: string): Layer => ({ d, stroke: { color: C.ink, width: 4 } });
  return {
    awake: [
      ...eyes.map((x) => flat(circle(x, eyeY, 7), C.ink)),
      ...eyes.map((x) => flat(circle(x + 2.5, eyeY - 2.5, 2.5), C.cream)),
      flat(ellipse(cx, mouthY, 8, 7), C.mouth),
    ],
    asleep: [
      ...eyes.map((x) => line(`M${x - 8} ${eyeY} Q${x} ${eyeY + 8} ${x + 8} ${eyeY}`)),
      line(`M${cx - 6} ${mouthY} Q${cx} ${mouthY + 5} ${cx + 6} ${mouthY}`),
    ],
  };
}

export const ANIMALS: Readonly<Record<AnimalKind, AnimalArt>> = {
  bunny: {
    body: [
      paper(ellipse(-20, -186, 14, 44, -8), C.cream),
      paper(ellipse(20, -186, 14, 44, 8), C.cream),
      flat(ellipse(-20, -182, 6, 31, -8), C.pink),
      flat(ellipse(20, -182, 6, 31, 8), C.pink),
      paper(ellipse(0, -50, 48, 52), C.creamShade),
      flat(ellipse(0, -42, 28, 34), C.cream),
      paper(ellipse(-24, -6, 22, 10), C.cream),
      paper(ellipse(24, -6, 22, 10), C.cream),
      paper(ellipse(0, -122, 46, 41), C.cream),
      flat(circle(-29, -110, 8), C.pink),
      flat(circle(29, -110, 8), C.pink),
      flat(ellipse(0, -113, 6, 4.5), C.coral),
    ],
    ...face(0, -128, 17, -99),
    hit: { x: 0, y: -100, r: 110 },
  },
  bear: {
    body: [
      paper(circle(-36, -156, 18), C.tan),
      paper(circle(36, -156, 18), C.tan),
      flat(circle(-36, -156, 9), C.creamShade),
      flat(circle(36, -156, 9), C.creamShade),
      paper(ellipse(0, -52, 58, 55), C.tanShade),
      flat(ellipse(0, -44, 34, 36), C.creamShade),
      paper(ellipse(-28, -6, 24, 11), C.tan),
      paper(ellipse(28, -6, 24, 11), C.tan),
      paper(ellipse(0, -120, 52, 45), C.tan),
      paper(ellipse(0, -103, 24, 18), C.cream),
      flat(ellipse(0, -112, 9, 6), C.ink),
    ],
    ...face(0, -131, 21, -97),
    hit: { x: 0, y: -100, r: 110 },
  },
  hedgehog: {
    body: [
      paper(polygon(spikes(-6, -52, 92, 72, 8, Math.PI * 0.94, Math.PI * 1.12)), C.lilac),
      paper(ellipse(6, -40, 66, 40), C.creamShade),
      paper(ellipse(-26, -5, 18, 9), C.cream),
      paper(ellipse(30, -5, 18, 9), C.cream),
      paper(
        'M4 -58 C4 -92 48 -94 66 -66 L88 -52 C82 -34 40 -24 20 -32 C8 -38 4 -46 4 -58 Z',
        C.cream,
      ),
      flat(circle(86, -53, 8), C.ink),
      flat(circle(26, -42, 7), C.pink),
    ],
    ...face(42, -66, 12, -41),
    hit: { x: 0, y: -60, r: 105 },
  },
};

export const BUSH: Figure = [
  paper(circle(-58, -52, 44), C.leaf),
  paper(circle(60, -56, 42), C.leaf),
  paper(circle(0, -72, 50), C.leafLight),
  paper(roundRect(-104, -48, 208, 62, 30), C.leaf),
  flat(ellipse(-52, -26, 12, 5, -24), C.leafLight),
  flat(ellipse(8, -18, 12, 5, 18), C.leafLight),
  flat(ellipse(58, -28, 12, 5, -18), C.leafLight),
];

export const CARROT: Figure = [
  paper(ellipse(-8, -50, 6, 15, -20), C.action),
  paper(ellipse(8, -50, 6, 15, 20), C.action),
  paper('M-15 -40 Q0 -50 15 -40 Q8 -8 0 14 Q-8 -8 -15 -40 Z', C.coral),
];

export const BUTTERFLY_WING: Figure = [
  paper(ellipse(24, -15, 25, 20, -20), C.pink),
  paper(ellipse(18, 16, 17, 14, 20), C.honey),
  flat(circle(26, -16, 7), C.cream),
];
export const BUTTERFLY_BODY: Figure = [paper(roundRect(-5, -26, 10, 50, 5), C.cream)];

/** Mutató kéz (utasítás beszéd helyett). A mutatóujj hegye a (0, 0). Kontúrt is kap, mert világos figurára mutat. */
const HAND_D =
  'M-11 11 Q-11 0 0 0 Q11 0 11 11 V44 Q38 42 38 64 V84 Q38 108 12 108 H-6 Q-24 108 -31 90 L-42 66 Q-46 54 -35 52 Q-28 51 -22 60 L-11 72 Z';
export const HAND: Figure = [
  { d: HAND_D, fill: C.cream, stroke: { color: C.ink, width: 4 }, cast: true },
];

const z = (x: number, y: number, s: number): Layer => ({
  d: `M${x} ${y} H${x + s} L${x} ${y + s} H${x + s}`,
  stroke: { color: C.cream, width: 5 },
});
export const ZZZ: Figure = [z(0, 0, 14), z(20, -26, 19), z(44, -60, 25)];

export const SPARKLE: Figure = [flat(polygon(spikes(0, 0, 6, 17, 5)), C.honey)];

/**
 * Katica felülnézetből, a feje +x irányba néz. Krémszínű papírszegélye van, mert a piros a sötét
 * réten elveszne: így az úton és a fűben is látszik.
 */
export const LADYBUG: Figure = [
  paper(`${ellipse(0, 0, 43, 37)} ${circle(37, 0, 22)}`, C.cream),
  flat(circle(36, 0, 16), C.ink),
  flat(ellipse(0, 0, 36, 30), C.red),
  { d: 'M-34 0 H26', stroke: { color: C.ink, width: 3 } },
  ...(
    [
      [-14, -14, 7],
      [-14, 14, 7],
      [9, -16, 6],
      [9, 16, 6],
    ] as const
  ).map(([x, y, r]) => flat(circle(x, y, r), C.ink)),
  flat(circle(42, -6, 4.5), C.cream),
  flat(circle(42, 6, 4.5), C.cream),
];

export const LADYBUG_HOME: Figure = [
  paper(roundRect(-52, -70, 104, 72, 10), C.cream),
  paper('M-70 -62 Q0 -146 70 -62 Q0 -76 -70 -62 Z', C.coral),
  paper('M-19 2 V-28 Q-19 -48 0 -48 Q19 -48 19 -28 V2 Z', C.brown),
  flat(circle(-22, -92, 7), C.cream),
  flat(circle(4, -104, 7), C.cream),
  flat(circle(27, -90, 7), C.cream),
];

export const LEAF_DONE: Figure = [
  paper('M-20 6 Q-16 -20 20 -16 Q18 16 -20 6 Z', C.honey),
  { d: 'M-16 4 Q0 -4 14 -12', stroke: { color: C.brown, width: 2.5 } },
];
export const LEAF_TODO: Figure = [flat(circle(0, -4, 7), C.mist)];
