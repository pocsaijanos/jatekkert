import { PathShape } from './path.types';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A pontok egymástól mért távolsága az újramintavételezés után (px). */
export const PATH_STEP_PX = 6;

/**
 * Az útvonal középvonala a dobozban, a kezdőponttól a házig. Tiszta függvény: csak a doboz méretétől
 * függ, így a jelenet átméretezéskor újra tudja számolni. Az eredmény egyenletesen mintavételezett.
 */
export function pathPoints(shape: PathShape, box: Box, step = PATH_STEP_PX): Point[] {
  const raw = rawShape(shape, box);
  return resample(raw, step);
}

function rawShape(shape: PathShape, b: Box): Point[] {
  if (shape === 'zigzag') return zigzag(b);
  const n = 240;
  const pts: Point[] = [];
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const r = Math.min(b.width, b.height) / 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    switch (shape) {
      case 'line':
        pts.push({ x: b.x + t * b.width, y: cy });
        break;
      case 'wave':
        pts.push({ x: b.x + t * b.width, y: cy - Math.sin(t * Math.PI * 3) * b.height * 0.3 });
        break;
      case 'circle': {
        // 0,8 fordulat, balról indul, óramutatóval egyezően: a ház nem kerül a katica mellé.
        const a = Math.PI + t * Math.PI * 2 * 0.8;
        pts.push({ x: cx + Math.cos(a) * r * 0.85, y: cy + Math.sin(a) * r * 0.85 });
        break;
      }
      case 'spiral': {
        // Kívülről befelé, 1,25 fordulat; a menetek távolsága nagyobb az útszélességnél,
        // és a belső vég elég tág a háznak.
        const a = Math.PI + t * Math.PI * 2 * 1.25;
        const rr = r * (0.95 - 0.52 * t);
        pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
        break;
      }
      case 'loop': {
        // Hurkos vonal (nyújtott ciklois, x = u − d·sin u): balról jobbra, középen egy hurokkal felül.
        const d = 2.2;
        const u = -Math.PI + t * Math.PI * 2;
        pts.push({
          // A vízszintes kiterjedés korlátozva, hogy a hurok ne legyen lapos széles képernyőn.
          x: cx + (u - d * Math.sin(u)) * (Math.min(b.width, b.height * 1.5) / (Math.PI * 2)),
          y: cy - Math.cos(u) * ((b.height * 0.5) / d),
        });
        break;
      }
      case 'hook': {
        // „J”: lefelé egyenes, majd balra felkunkorodó félkör.
        const down = 0.6;
        const hx = cx + r * 0.35;
        const top = b.y + b.height * 0.05;
        const turnY = b.y + b.height * 0.62;
        const rad = Math.min(r * 0.45, (b.y + b.height - turnY) * 0.9);
        if (t <= down) pts.push({ x: hx, y: top + (t / down) * (turnY - top) });
        else {
          const a = ((t - down) / (1 - down)) * Math.PI * 1.1;
          pts.push({ x: hx - rad + Math.cos(a) * rad, y: turnY + Math.sin(a) * rad });
        }
        break;
      }
    }
  }
  return pts;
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

/** Chaikin-sarokvágás: a végpontok megmaradnak, a belső csúcsok lekerekednek. */
function chaikin(pts: readonly Point[]): Point[] {
  const out: Point[] = [pts[0]!];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const c = pts[i + 1]!;
    if (i > 0) out.push({ x: a.x * 0.75 + c.x * 0.25, y: a.y * 0.75 + c.y * 0.25 });
    if (i < pts.length - 2) out.push({ x: a.x * 0.25 + c.x * 0.75, y: a.y * 0.25 + c.y * 0.75 });
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

/** Egyenletes ívhossz szerinti mintavételezés. */
export function resample(pts: readonly Point[], step: number): Point[] {
  if (pts.length < 2) return [...pts];
  const out: Point[] = [pts[0]!];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let d = step - carry;
    while (d <= len) {
      const f = d / len;
      out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      d += step;
    }
    carry = len - (d - step);
  }
  const last = pts[pts.length - 1]!;
  const tail = out[out.length - 1]!;
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > step * 0.25) out.push(last);
  return out;
}

/**
 * A ponthoz legközelebbi középvonal-pont indexe egy ablakon belül. Az ablak miatt a katica nem
 * „ugrik át” a spirál vagy a hurok egy másik menetére, ahol a középvonal közel kerül önmagához.
 */
export function nearestInWindow(
  pts: readonly Point[],
  p: Point,
  from: number,
  to: number,
): { index: number; dist: number } {
  let best = Math.max(0, from);
  let bestD = Infinity;
  for (let i = Math.max(0, from); i <= Math.min(pts.length - 1, to); i++) {
    const q = pts[i]!;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: bestD };
}
