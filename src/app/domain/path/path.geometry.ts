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
      case 'zigzag': {
        // 4 szakasz: fel–le–fel–le, éles sarkokkal.
        const seg = t * 4;
        const k = Math.floor(Math.min(seg, 3.9999));
        const f = seg - k;
        const from = k % 2 === 0 ? 1 : -1;
        pts.push({ x: b.x + t * b.width, y: cy + (from - 2 * from * f) * b.height * 0.32 });
        break;
      }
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
