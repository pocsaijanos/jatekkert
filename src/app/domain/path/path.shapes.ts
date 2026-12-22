import { Box, PATH_STEP_PX, Point, chaikin, resample, rounded, smooth } from './path.geometry';
import { PathRoute, PathShape } from './path.types';

/** Egy forma középvonala a dobozban, a katicától a házig. */
type Draw = (b: Box) => Point[];
type Corner = readonly [x: number, y: number];

const frame = (b: Box) => ({
  cx: b.x + b.width / 2,
  cy: b.y + b.height / 2,
  h: b.height,
  r: Math.min(b.width, b.height) / 2,
});

function curve(at: (t: number) => Point, n = 240): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => at(i / n));
}

/** Lekerekített töröttvonal a doboz arányaiban (0..1); a sarkok sugara a magassághoz mérve. */
const polyline =
  (at: readonly Corner[], radius: number): Draw =>
  (b) =>
    rounded(
      at.map(([x, y]) => ({ x: b.x + x * b.width, y: b.y + y * b.height })),
      radius * b.height,
    );

/** Lekerekített töröttvonal egy középre tett téglalapban; a sarkok -1..1 koordinátákban. */
function corners(
  cx: number,
  cy: number,
  w: number,
  h: number,
  at: readonly (readonly [number, number])[],
  r: number,
): Point[] {
  return rounded(
    at.map(([x, y]) => ({ x: cx + (x * w) / 2, y: cy + (y * h) / 2 })),
    r,
  );
}

/**
 * Cikcakk: 4 szakasz fel–le, lekerekített csúcsokkal. Éles csúcsnál a kanyart levágó ujj túl messze
 * kerülne a középvonaltól; a kerekítés a látható utat is a természetes mozdulathoz igazítja.
 */
function zigzag(b: Box): Point[] {
  const cy = b.y + b.height / 2;
  const amp = b.height * 0.32;
  let pts: Point[] = [0, 1, 2, 3, 4].map((k) => ({
    x: b.x + (k / 4) * b.width,
    y: cy + (k % 2 === 0 ? amp : -amp),
  }));
  for (let it = 0; it < 3; it++) pts = chaikin(pts);
  return pts;
}

/** Egy vagy két hurok egymás után (írott „e”, „ee”), nyújtott ciklois: x = v − d·sin v. */
const loops =
  (turns: 1 | 2, d: number, aspect: number): Draw =>
  (b) => {
    const { cx, cy, h } = frame(b);
    const w = Math.min(b.width, h * aspect);
    return curve((t) => {
      const v = (t - 0.5) * Math.PI * 2 * turns;
      const u = turns === 1 ? v : v + Math.PI;
      return {
        x: cx + (v - d * Math.sin(u)) * (w / (Math.PI * 2 * turns)),
        y: cy - Math.cos(u) * h * 0.42,
      };
    });
  };

const SHAPES: Readonly<Record<PathShape, Draw>> = {
  line: polyline(
    [
      [0, 0.5],
      [1, 0.5],
    ],
    0,
  ),
  down: polyline(
    [
      [0.5, 0],
      [0.5, 1],
    ],
    0,
  ),
  slope: polyline(
    [
      [0, 0.88],
      [1, 0.12],
    ],
    0,
  ),
  step: polyline(
    [
      [0, 0.85],
      [0.5, 0.85],
      [0.5, 0.15],
      [1, 0.15],
    ],
    0.3,
  ),
  stairs: polyline(
    [
      [0, 0.95],
      [0.3, 0.95],
      [0.3, 0.65],
      [0.55, 0.65],
      [0.55, 0.35],
      [0.8, 0.35],
      [0.8, 0.05],
      [1, 0.05],
    ],
    0.15,
  ),
  peaks: polyline(
    [
      [0, 0.95],
      [0.2, 0.4],
      [0.38, 0.85],
      [0.66, -0.12],
      [1, 0.95],
    ],
    0.16,
  ),
  wave: (b) => {
    const { cy, h } = frame(b);
    return curve((t) => ({ x: b.x + t * b.width, y: cy - Math.sin(t * Math.PI * 3) * h * 0.3 }));
  },
  zigzag,
  circle: (b) => {
    // 0,8 fordulat, balról indul, óramutatóval egyezően: a ház nem kerül a katica mellé.
    const { cx, cy, r } = frame(b);
    return curve((t) => {
      const a = Math.PI + t * Math.PI * 2 * 0.8;
      return { x: cx + Math.cos(a) * r * 0.85, y: cy + Math.sin(a) * r * 0.85 };
    });
  },
  spiral: (b) => {
    // Kívülről befelé, 1,25 fordulat; a menetek távolsága nagyobb az útszélességnél, és a belső
    // vég elég tág a háznak.
    const { cx, cy, r } = frame(b);
    return curve((t) => {
      const a = Math.PI + t * Math.PI * 2 * 1.25;
      const rr = r * (0.95 - 0.52 * t);
      return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr };
    });
  },
  hook: (b) => {
    // „J”: lefelé egyenes, majd balra felkunkorodó félkör.
    const { cx, h, r } = frame(b);
    const x = cx + r * 0.35;
    const turnY = b.y + h * 0.62;
    const rad = Math.min(r * 0.45, h * 0.38 * 0.9);
    return [
      { x, y: b.y + h * 0.05 },
      ...curve((t) => {
        const a = t * Math.PI * 1.1;
        return { x: x - rad + Math.cos(a) * rad, y: turnY + Math.sin(a) * rad };
      }),
    ];
  },
  loop: loops(1, 2.2, 1.5),
  loops: loops(2, 2.8, 1.9),
  hill: (b) => {
    const { h } = frame(b);
    // Egy nagy domb; fejjel lefelé völgy.
    return curve((t) => ({
      x: b.x + t * b.width,
      y: b.y + h * (0.9 - 0.8 * Math.sin(t * Math.PI)),
    }));
  },
  swing: (b) => {
    const { cy, h } = frame(b);
    // Fekvő S: egy domb és egy völgy.
    return curve((t) => ({ x: b.x + t * b.width, y: cy - Math.sin(t * Math.PI * 2) * h * 0.38 }));
  },
  garland: (b) => {
    const { cy, h } = frame(b);
    // Füzér („uuu”): három öböl függőleges szárakkal, félkör fordulókkal. Fejjel lefelé „nnn”.
    return rounded(
      [0, 1, 2, 3, 4, 5].flatMap((k) => {
        const x = b.x + (k / 5) * b.width;
        const down = { x, y: cy + h * 0.32 };
        const up = { x, y: cy - h * 0.32 };
        return k % 2 ? [down, up] : [up, down];
      }),
      b.width / 10,
    );
  },
  uturn: (b) => {
    const { cx, cy, h } = frame(b);
    // Fent jobbra, nagy fordulóval lent vissza. A ház a katica alatt van.
    const w = Math.min(b.width, h * 1.7);
    return corners(
      cx,
      cy,
      w,
      h * 0.84,
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ],
      h * 0.42,
    );
  },
  ess: (b) => {
    const { cx, cy, h } = frame(b);
    // Nagy S betű: fent jobbról indul, két ellentétes félkör, lent balra ér véget.
    const w = h * 1.15;
    return corners(
      cx,
      cy,
      w,
      h,
      [
        [1, -1],
        [-1, -1],
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ],
      h * 0.25,
    );
  },
  square: (b) => {
    const { cx, cy, h } = frame(b);
    // Nyitott négyzet a bal felső saroktól; az utolsó oldal rövid, hogy a ház ne a katicára essen.
    const w = Math.min(b.width, h * 1.25);
    return corners(
      cx,
      cy,
      w,
      h,
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
        [-1, 0.15],
      ],
      h * 0.18,
    );
  },
  triangle: (b) => {
    const { cx, cy, h } = frame(b);
    // Nyitott háromszög: fel, le, majd vissza az alapon, a kezdőpont előtt megáll.
    const w = Math.min(b.width, h * 1.6);
    return corners(
      cx,
      cy,
      w,
      h,
      [
        [-1, 1],
        [0, -1.12],
        [1, 1],
        [-0.25, 1],
      ],
      h * 0.15,
    );
  },
  cloud: (b) => {
    const { cx, h } = frame(b);
    // Felhő: három púp, a középső a legnagyobb.
    const w = Math.min(b.width, h * 1.75) / 2;
    const arc = (x: number, y: number, r: number, from: number, to: number) =>
      curve((t) => {
        const a = Math.PI * (from + (to - from) * t);
        return { x: cx + x * w + Math.cos(a) * r * h, y: b.y + y * h + Math.sin(a) * r * h };
      });
    return smooth(
      [
        ...arc(-0.64, 0.68, 0.27, 0.8, 1.72),
        ...arc(0, 0.4, 0.4, 1.0, 2.0),
        ...arc(0.64, 0.68, 0.27, 1.28, 2.2),
      ],
      h * 0.1,
    );
  },
  heart: (b) => {
    const { cx, cy, h } = frame(b);
    // Szív az alsó csúcsától, először a bal ív. A felső bevágást simítjuk, a végén nyitott.
    const s = Math.min(b.width / 38, h / 29);
    const raw = curve((t) => {
      const a = Math.PI + t * Math.PI * 2 * 0.83;
      const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
      return { x: cx + 16 * Math.sin(a) ** 3 * s * 1.15, y: cy - (y + 2.8) * s };
    });
    return smooth(raw, h * 0.11);
  },
  snake: (b) => {
    const { cx, cy, h } = frame(b);
    // Kígyó: három sor, két fordulóval.
    const w = Math.min(b.width, h * 1.75);
    return corners(
      cx,
      cy,
      w,
      h,
      [
        [-1, -1],
        [1, -1],
        [1, 0],
        [-1, 0],
        [-1, 1],
        [1, 1],
      ],
      h * 0.25,
    );
  },
  eight: (b) => {
    const { cx, cy, h } = frame(b);
    // Fekvő nyolcas a bal széltől, 0,86 kör: a ház a bal hurokban, de a kezdőponttól távol van.
    const w = Math.min(b.width, h * 1.9) / 2;
    return curve((t) => {
      const a = Math.PI + t * Math.PI * 2 * 0.86;
      return { x: cx + Math.cos(a) * w, y: cy - Math.sin(2 * a) * h * 0.46 };
    });
  },
};

/**
 * Az útvonal középvonala, egyenletesen mintavételezve. Tiszta függvény: csak a doboz méretétől függ,
 * így a jelenet átméretezéskor újra tudja számolni.
 */
export function routePoints({ shape, flipped }: PathRoute, b: Box): Point[] {
  const pts = resample(SHAPES[shape](b), PATH_STEP_PX);
  return flipped ? pts.map((p) => ({ x: p.x, y: 2 * b.y + b.height - p.y })) : pts;
}
