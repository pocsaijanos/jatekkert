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

/** Chaikin-sarokvágás: a végpontok megmaradnak, a belső csúcsok lekerekednek. */
export function chaikin(pts: readonly Point[]): Point[] {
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

/** Töröttvonal, a belső csúcsokon `radius` sugarú érintő körívvel (rövid oldalon kisebbel). */
export function rounded(v: readonly Point[], radius: number): Point[] {
  const out: Point[] = [v[0]!];
  for (let i = 1; i < v.length - 1; i++) {
    const [a, p, c] = [v[i - 1]!, v[i]!, v[i + 1]!];
    const la = Math.hypot(a.x - p.x, a.y - p.y);
    const lc = Math.hypot(c.x - p.x, c.y - p.y);
    const ua = { x: (a.x - p.x) / la, y: (a.y - p.y) / la };
    const uc = { x: (c.x - p.x) / lc, y: (c.y - p.y) / lc };
    const half = Math.acos(Math.max(-1, Math.min(1, ua.x * uc.x + ua.y * uc.y))) / 2;
    // A szélső szakasz teljes hossza felhasználható, a közbülsőké csak félig.
    const room = Math.min(i === 1 ? la : la / 2, i === v.length - 2 ? lc : lc / 2);
    const cut = Math.min(radius / Math.tan(half), room);
    const r = cut * Math.tan(half);
    const bis = { x: ua.x + uc.x, y: ua.y + uc.y };
    const lb = Math.hypot(bis.x, bis.y);
    const o = {
      x: p.x + (bis.x / lb) * (r / Math.sin(half)),
      y: p.y + (bis.y / lb) * (r / Math.sin(half)),
    };
    const from = Math.atan2(p.y + ua.y * cut - o.y, p.x + ua.x * cut - o.x);
    const to = Math.atan2(p.y + uc.y * cut - o.y, p.x + uc.x * cut - o.x);
    const sweep = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    for (let k = 0; k <= 24; k++)
      out.push({
        x: o.x + Math.cos(from + (sweep * k) / 24) * r,
        y: o.y + Math.sin(from + (sweep * k) / 24) * r,
      });
  }
  out.push(v.at(-1)!);
  return out;
}

/** Mozgóátlag ívhossz szerint, `reach` px-re mindkét irányban; a végpontok a helyükön maradnak. */
export function smooth(pts: readonly Point[], reach: number): Point[] {
  const p = resample(pts, PATH_STEP_PX);
  const max = Math.round(reach / PATH_STEP_PX);
  return p.map((_, i) => {
    const k = Math.min(max, i, p.length - 1 - i);
    let x = 0;
    let y = 0;
    for (let j = i - k; j <= i + k; j++) {
      x += p[j]!.x;
      y += p[j]!.y;
    }
    return { x: x / (2 * k + 1), y: y / (2 * k + 1) };
  });
}
