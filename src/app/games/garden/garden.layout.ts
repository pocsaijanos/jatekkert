import { Rect } from '../../core/input/pointer-router';
import { ZONE_ORDER, ZoneId } from '../../domain/world/world.types';

/** A kert függőleges sávjai a képernyő magasságához képest. */
export const GROUND_TOP = 0.36;
export const GROUND_BOTTOM = 0.86;
/** Ennyire lehet a zóna széléhez rakni (relatív), hogy a figura ne lógjon át a szomszédba. */
const EDGE = 0.06;

/** Három egymás melletti zóna (rét, tópart, domb), közöttük kis rés. */
export function zoneRects(width: number, height: number): Record<ZoneId, Rect> {
  const gap = width * 0.015;
  const w = (width - gap * (ZONE_ORDER.length + 1)) / ZONE_ORDER.length;
  const y = height * GROUND_TOP;
  const h = height * (GROUND_BOTTOM - GROUND_TOP);
  const out = {} as Record<ZoneId, Rect>;
  ZONE_ORDER.forEach((id, i) => (out[id] = { x: gap + i * (w + gap), y, width: w, height: h }));
  return out;
}

export function zoneAt(rects: Record<ZoneId, Rect>, x: number, y: number): ZoneId | null {
  for (const id of ZONE_ORDER) {
    const r = rects[id];
    if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) return id;
  }
  return null;
}

export function toRel(r: Rect, x: number, y: number): { x: number; y: number } {
  const clamp = (v: number) => Math.min(1 - EDGE, Math.max(EDGE, v));
  return { x: clamp((x - r.x) / r.width), y: clamp((y - r.y) / r.height) };
}

export function fromRel(r: Rect, rx: number, ry: number): { x: number; y: number } {
  return { x: r.x + rx * r.width, y: r.y + ry * r.height };
}
