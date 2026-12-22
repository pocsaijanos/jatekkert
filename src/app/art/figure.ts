/**
 * Papírfigura-leírás: rétegek SVG-útvonalként. Tiszta adat, így ugyanazt a figurát rajzolja a
 * Pixi (játékok) és az Angular SVG-komponense (csempék, kezdőképernyő). Nincs két külön rajz.
 */
export interface Layer {
  readonly d: string;
  readonly fill?: number;
  readonly stroke?: { readonly color: number; readonly width: number };
  /** Vet-e árnyékot az alatta lévő rétegekre (ettől lesz papírkivágás-hatás). */
  readonly cast?: boolean;
}
export type Figure = readonly Layer[];

export interface Placement {
  readonly figure: Figure;
  readonly x: number;
  readonly y: number;
  readonly scale?: number;
  readonly rotate?: number;
}

/** A vetett árnyék két eltolt, áttetsző másolat: szűrő nélkül is puha, és nem terheli az iPad GPU-ját. */
export const SHADOWS = [
  { dx: 3, dy: 5, alpha: 0.16 },
  { dx: 5, dy: 9, alpha: 0.12 },
] as const;

export function ellipse(cx: number, cy: number, rx: number, ry: number, deg = 0): string {
  const a = (deg * Math.PI) / 180;
  const dx = Math.cos(a) * rx;
  const dy = Math.sin(a) * rx;
  const p = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const arc = (x: number, y: number) => `A${rx} ${ry} ${deg} 1 1 ${p(x, y)}`;
  return `M${p(cx - dx, cy - dy)} ${arc(cx + dx, cy + dy)} ${arc(cx - dx, cy - dy)} Z`;
}

export const circle = (cx: number, cy: number, r: number): string => ellipse(cx, cy, r, r);

export function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  return (
    `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} ` +
    `Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} ` +
    `V${y + r} Q${x} ${y} ${x + r} ${y} Z`
  );
}

export function polygon(points: readonly (readonly [number, number])[]): string {
  return `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L')} Z`;
}

/** Csillag / tüskesor: váltakozó sugarú pontok egy íven. */
export function spikes(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  count: number,
  from = -Math.PI / 2,
  sweep = Math.PI * 2,
): [number, number][] {
  const n = count * 2;
  const last = sweep >= Math.PI * 2 ? n - 1 : n;
  return Array.from({ length: last + 1 }, (_, i) => {
    const r = i % 2 ? outer : inner;
    const a = from + (i / n) * sweep;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}
