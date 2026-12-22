import { Rect } from '../../core/input/pointer-router';

/** A guruló gyümölcs mérete mindkét oldalon (kb. 95 pt), hogy az átgurulás folytonos legyen. */
export const FRUIT_SIZE = 1.25;
/** A gyümölcs sugara ebben a méretben: ennyivel van a közepe a talaj felett, és ebből forog. */
export const FRUIT_R = 38 * FRUIT_SIZE;
/** Ennyivel kell a gyümölcsöt felemelni, hogy a húzás kosárba tételnek számítson. */
const LIFT_PX = 70;

export const basketXs = (b: Rect, count: number): number[] =>
  Array.from({ length: count }, (_, i) => b.x + (b.width / count) * (i + 0.5));

/**
 * Melyik kosárnál engedte el? Nagyvonalú: a kosár teljes oszlopa számít, magasságban is, mert a
 * válogatás a feladat, nem a célzás. Null, ha épp csak megmozdította a gyümölcsöt.
 */
export function basketAt(b: Rect, count: number, homeY: number, x: number, y: number) {
  if (y > homeY - LIFT_PX) return null;
  const i = Math.floor(((x - b.x) / b.width) * count);
  return Math.min(count - 1, Math.max(0, i));
}
