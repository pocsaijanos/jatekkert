import { EventBus, Unsubscribe } from '../event-bus';
import {
  InputLayout,
  InputZoneId,
  PointerRouter,
  Rect,
  ZoneSpec,
  layoutZones,
} from './pointer-router';

export interface ZonePointerEvent {
  readonly pointerId: number;
  /** A felülethez (= Pixi stage) relatív CSS-pixel. */
  readonly x: number;
  readonly y: number;
  /** `event.timeStamp`: ugyanaz az időalap, mint a `performance.now()`, de a bemenet idejét adja, nem a handlerét. */
  readonly t: number;
}

export type InputZoneEvents = {
  down: ZonePointerEvent;
  move: ZonePointerEvent;
  up: ZonePointerEvent;
  /** Az OS elvette az érintést (pl. rendszergesztus). A játék ne értékelje koppintásként. */
  cancel: ZonePointerEvent;
};

/** Egy játékos bemeneti területe. A játékmodul csak ezt látja, a DOM-ot nem. */
export interface InputZone {
  readonly id: InputZoneId;
  readonly bounds: Rect;
  on<K extends keyof InputZoneEvents>(
    type: K,
    handler: (e: InputZoneEvents[K]) => void,
  ): Unsubscribe;
}

class Zone implements InputZone {
  readonly bus = new EventBus<InputZoneEvents>();
  bounds: Rect = { x: 0, y: 0, width: 0, height: 0 };

  constructor(readonly id: InputZoneId) {}

  on<K extends keyof InputZoneEvents>(
    type: K,
    handler: (e: InputZoneEvents[K]) => void,
  ): Unsubscribe {
    return this.bus.on(type, handler);
  }
}

/**
 * DOM-adapter: Pointer Eventseket hallgat egy elemen, és a `PointerRouter` alapján
 * a zónáknak továbbítja. A zóna-objektumok stabilak, a layout változása csak a bounds-ot frissíti.
 */
export class InputSurface {
  private readonly router = new PointerRouter();
  private readonly zones = new Map<InputZoneId, Zone>();
  private readonly ac = new AbortController();

  constructor(private readonly el: HTMLElement) {
    const opts = { signal: this.ac.signal };
    el.addEventListener('pointerdown', (e) => this.onDown(e as PointerEvent), opts);
    el.addEventListener('pointermove', (e) => this.forward('move', e as PointerEvent, false), opts);
    el.addEventListener('pointerup', (e) => this.forward('up', e as PointerEvent, true), opts);
    el.addEventListener(
      'pointercancel',
      (e) => this.forward('cancel', e as PointerEvent, true),
      opts,
    );
  }

  setLayout(layout: InputLayout, width: number, height: number): void {
    const specs: ZoneSpec[] = layoutZones(layout, width, height);
    this.router.setZones(specs);
    for (const s of specs) this.zoneImpl(s.id).bounds = s.rect;
  }

  zone(id: InputZoneId): InputZone {
    return this.zoneImpl(id);
  }

  destroy(): void {
    this.ac.abort();
    this.router.reset();
    for (const z of this.zones.values()) z.bus.clear();
  }

  private zoneImpl(id: InputZoneId): Zone {
    let z = this.zones.get(id);
    if (!z) this.zones.set(id, (z = new Zone(id)));
    return z;
  }

  private onDown(e: PointerEvent): void {
    const p = this.toLocal(e);
    const id = this.router.down(p.pointerId, p.x, p.y);
    if (!id) return;
    this.zones.get(id)?.bus.emit('down', p);
    // Capture: a move/up akkor is ide jön, ha az ujj elhagyja az elemet. Csak kényelmi funkció:
    // ha a pointer közben már megszűnt, a böngésző NotFoundError-t dob. Ez nem akaszthatja el a bemenetet.
    try {
      this.el.setPointerCapture?.(e.pointerId);
    } catch {
      /* nincs aktív pointer, capture nélkül is működik */
    }
  }

  private forward(type: 'move' | 'up' | 'cancel', e: PointerEvent, release: boolean): void {
    const id = release ? this.router.up(e.pointerId) : this.router.route(e.pointerId);
    if (id) this.zones.get(id)?.bus.emit(type, this.toLocal(e));
  }

  private toLocal(e: PointerEvent): ZonePointerEvent {
    const r = this.el.getBoundingClientRect();
    return { pointerId: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp };
  }
}
