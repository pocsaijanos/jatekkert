import { Layer } from './figure';
import { PALETTE as C } from './palette';

export interface Area {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A talaj vonala: ezen állnak a figurák. */
export const groundY = (a: Area): number => a.y + a.height * 0.8;

const HILLS = [
  { color: C.hillFar, top: 0.44, amp: 0.05, wave: 520, shift: 0 },
  { color: C.hillMid, top: 0.6, amp: 0.045, wave: 390, shift: 1.7 },
  { color: C.ground, top: 0.775, amp: 0.012, wave: 640, shift: 3.1 },
] as const;

/**
 * Rétegzett dombok. A hullám a globális x-ből számol, ezért a közös játék két fele (két külön
 * rajz) a középvonalnál folytonosan illeszkedik.
 */
export function landscape(a: Area): Layer[] {
  const right = a.x + a.width;
  const bottom = a.y + a.height;
  return [
    { d: `M${a.x} ${a.y} H${right} V${bottom} H${a.x} Z`, fill: C.sky },
    ...HILLS.map(({ color, top, amp, wave, shift }): Layer => {
      const pts: string[] = [];
      const steps = Math.ceil(a.width / 24);
      for (let i = 0; i <= steps; i++) {
        const x = a.x + (a.width * i) / steps;
        const y = a.y + a.height * (top + amp * Math.sin((x / wave) * Math.PI * 2 + shift));
        pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return {
        d: `M${a.x} ${bottom} L${pts.join(' L')} L${right} ${bottom} Z`,
        fill: color,
        cast: true,
      };
    }),
  ];
}
