export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** `full`: egy játékos a teljes felületen. `left`/`right`: közös játék, bal a húgé, jobb a bátyé. */
export type InputZoneId = 'full' | 'left' | 'right';
export type InputLayout = 'full' | 'split';

export interface ZoneSpec {
  readonly id: InputZoneId;
  readonly rect: Rect;
}

export function layoutZones(layout: InputLayout, width: number, height: number): ZoneSpec[] {
  if (layout === 'full') return [{ id: 'full', rect: { x: 0, y: 0, width, height } }];
  const half = width / 2;
  return [
    { id: 'left', rect: { x: 0, y: 0, width: half, height } },
    { id: 'right', rect: { x: half, y: 0, width: width - half, height } },
  ];
}

const contains = (r: Rect, x: number, y: number) =>
  x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;

/**
 * Tiszta (DOM-mentes) érintés-útválasztó. A `pointerdown` helye dönti el a zónát,
 * és a `pointerId` az elengedésig ahhoz a zónához kötődik. Ha az egyik gyerek keze
 * átcsúszik a másik oldalra, az érintés nem „lopódik el”.
 */
export class PointerRouter {
  private zones: readonly ZoneSpec[] = [];
  private readonly bound = new Map<number, InputZoneId>();

  setZones(zones: readonly ZoneSpec[]): void {
    this.zones = zones;
  }

  down(pointerId: number, x: number, y: number): InputZoneId | null {
    const zone = this.zones.find((z) => contains(z.rect, x, y));
    if (!zone) return null;
    this.bound.set(pointerId, zone.id);
    return zone.id;
  }

  route(pointerId: number): InputZoneId | null {
    return this.bound.get(pointerId) ?? null;
  }

  up(pointerId: number): InputZoneId | null {
    const id = this.route(pointerId);
    this.bound.delete(pointerId);
    return id;
  }

  reset(): void {
    this.bound.clear();
  }
}
