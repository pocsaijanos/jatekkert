import { Container, Graphics } from 'pixi.js';
import { Unsubscribe } from '../../core/event-bus';
import { InputZone } from '../../core/input/input-surface';
import { SoundService } from '../../core/sound/sound.service';
import {
  PendingReward,
  WorldItem,
  WorldState,
  ZONE_ORDER,
  ZoneId,
} from '../../domain/world/world.types';
import { isZoneFull } from '../../domain/world/world.logic';
import { createButterfly, createHand, createSparkle, createWorldItem } from '../shared/art';
import { fromRel, toRel, zoneAt, zoneRects } from './garden.layout';

export interface GardenCallbacks {
  /** Lerakás: a mentett új állapotot és az esetleg megnyílt zónát adja. Hibánál a jutalom visszaszáll a kosárba. */
  place(
    pendingId: string,
    zone: ZoneId,
    x: number,
    y: number,
  ): Promise<{ state: WorldState; unlocked: ZoneId | null }>;
  move(itemId: string, x: number, y: number): Promise<void>;
}

interface Tween {
  start: number;
  ms: number;
  fn: (t: number) => void;
  done?: () => void;
}

interface Drag {
  pointerId: number;
  view: Container;
  /** Lerakatlan jutalom vagy már lerakott elem. */
  pending?: PendingReward;
  item?: WorldItem;
  dx: number;
  dy: number;
}

/**
 * Színek (WCAG 2.1 AA, 1.4.11 nem szöveges kontraszt ≥ 3:1, mérve):
 * - a zónák határa INK kontúr: égen 8,1:1, réten 5,5:1, tóparton 5,6:1, dombon 5,8:1;
 * - a tárgyak és állatok sziluettje INK kontúr (lásd art.ts), ugyanezekkel az arányokkal;
 * - víz a tóparton 3,2:1; zárt zóna kitöltése az égen 3,8:1, rajta a fehér felhők 4,4:1;
 * - kosár az égen 3,2:1, kontúrja 8,5:1.
 */
const SKY = 0xe6eff5;
const INK = 0x3d4a3a;
const ZONE_COLORS: Record<ZoneId, number> = { meadow: 0xa9d38a, pond: 0x9fd0dc, hill: 0xe2c983 };
const LOCKED = 0x6b7a8c;
const HIT_R = 60;
const HINT_AFTER_MS = 3000;

/**
 * A közös kert jelenete (záró rituálé). A gyerek maga húzza a kosárból az új elemet a kertbe:
 * ahová engedi, oda kerül. Nincs „rossz” hely: zárt vagy tele zónánál, illetve a kerten kívül
 * a jutalom puhán visszaszáll a kosárba. Lerakás után az elem örül (ugrál, állat körbesétál),
 * új zóna nyílásakor eloszlik a köd.
 */
export class GardenScene {
  private readonly sky = new Graphics();
  private readonly ground = new Graphics();
  private readonly items = new Container();
  private readonly fog = new Container();
  private readonly basket = new Container();
  private readonly fx = new Container();
  private readonly hand = createHand();
  private readonly fogs = new Map<ZoneId, Container>();
  private readonly views = new Map<string, Container>();
  private readonly subs: Unsubscribe[] = [];
  private tweens: Tween[] = [];
  private rects = zoneRects(1, 1);
  private width = 1;
  private height = 1;
  private state: WorldState | null = null;
  private pendingView: { reward: PendingReward; view: Container } | null = null;
  private drag: Drag | null = null;
  private busy = false;
  private lastInteraction = 0;
  private now = 0;

  constructor(
    readonly root: Container,
    private readonly input: InputZone,
    private readonly sound: SoundService,
    private readonly cb: GardenCallbacks,
  ) {
    this.items.sortableChildren = true;
    root.addChild(this.sky, this.ground, this.items, this.fog, this.basket, this.fx, this.hand);
    this.hand.visible = false;
    this.subs.push(
      input.on('down', (e) => this.down(e.pointerId, e.x, e.y)),
      input.on('move', (e) => this.moveTo(e.pointerId, e.x, e.y)),
      input.on('up', (e) => void this.up(e.pointerId, e.x, e.y)),
      input.on('cancel', (e) => this.cancel(e.pointerId)),
    );
  }

  destroy(): void {
    this.subs.forEach((off) => off());
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.rects = zoneRects(width, height);
    this.sky.clear().rect(0, 0, width, height).fill(SKY);
    this.ground.clear();
    for (const id of ZONE_ORDER) {
      const r = this.rects[id];
      this.ground
        .roundRect(r.x, r.y, r.width, r.height, 28)
        .fill(ZONE_COLORS[id])
        .stroke({ width: 4, color: INK });
      if (id === 'pond')
        this.ground
          .ellipse(r.x + r.width * 0.5, r.y + r.height * 0.3, r.width * 0.3, r.height * 0.12)
          .fill(0x24719a);
      if (id === 'hill')
        this.ground
          .ellipse(r.x + r.width * 0.5, r.y + r.height * 0.22, r.width * 0.4, r.height * 0.14)
          .fill(0xd2b064)
          .stroke({ width: 3, color: INK });
    }
    this.basket.position.set(width / 2, height * 0.94);
    this.drawBasket();
    this.drawFog();
    if (this.state) this.render(this.state, false);
  }

  /** A mentett állapot kirajzolása. Az új elem ünneplését a `celebrate` végzi. */
  render(state: WorldState, animateUnlock = true): void {
    const prev = this.state;
    this.state = state;
    const seen = new Set<string>();
    for (const item of state.items) {
      seen.add(item.id);
      let view = this.views.get(item.id);
      if (!view) {
        view = createWorldItem(item.kind, item.variant);
        this.views.set(item.id, view);
        this.items.addChild(view);
      }
      if (this.drag?.view !== view) this.placeView(view, item);
    }
    for (const [id, view] of this.views)
      if (!seen.has(id)) {
        view.destroy({ children: true });
        this.views.delete(id);
      }

    for (const id of ZONE_ORDER) {
      const f = this.fogs.get(id);
      if (!f) continue;
      const open = state.unlockedZones.includes(id);
      const wasOpen = prev?.unlockedZones.includes(id) ?? open;
      if (open && !wasOpen && animateUnlock) this.tween(1400, (t) => (f.alpha = 1 - t));
      else f.alpha = open ? 0 : 1;
    }
    this.showPending(state.pendingRewards[0] ?? null, state.pendingRewards.length);
  }

  /** Lerakás utáni öröm: az elem ugrál, csillogás; állatnál körbesétál; új zónánál ünnep. */
  celebrate(itemId: string, unlocked: ZoneId | null): void {
    const view = this.views.get(itemId);
    const item = this.state?.items.find((i) => i.id === itemId);
    if (!view || !item) return;
    this.sound.play('place');
    const base = { x: view.x, y: view.y };
    this.tween(700, (t) => view.scale.set(1 + 0.25 * Math.sin(t * Math.PI)));
    this.sparkles(base.x, base.y - 40);
    if (item.kind === 'animal') {
      this.tween(
        2200,
        (t) => {
          const a = t * Math.PI * 2;
          view.position.set(base.x + Math.sin(a) * 50, base.y + (1 - Math.cos(a)) * 14);
          view.scale.x = Math.cos(a) >= 0 ? 1 : -1;
        },
        () => {
          view.position.set(base.x, base.y);
          view.scale.set(1);
        },
      );
    } else {
      const fly = createButterfly();
      fly.scale.set(0.45);
      this.fx.addChild(fly);
      this.tween(
        2200,
        (t) => {
          const a = t * Math.PI * 2;
          fly.position.set(base.x + Math.cos(a) * 70, base.y - 70 + Math.sin(a * 2) * 25);
        },
        () => fly.destroy(),
      );
    }
    if (unlocked) {
      this.sound.play('reward');
      const r = this.rects[unlocked];
      for (let i = 0; i < 4; i++)
        this.sparkles(r.x + r.width * (0.2 + i * 0.2), r.y + r.height * 0.4);
    }
  }

  update(now: number): void {
    this.now = now;
    this.tweens = this.tweens.filter((tw) => {
      const t = Math.min((now - tw.start) / tw.ms, 1);
      tw.fn(t);
      if (t < 1) return true;
      tw.done?.();
      return false;
    });

    // Utasítás szöveg helyett: kéz húzza a kosárból a rétre, ha a gyerek még nem nyúlt hozzá.
    const hint =
      !!this.pendingView && !this.drag && !this.busy && now - this.lastInteraction > HINT_AFTER_MS;
    this.hand.visible = hint;
    if (hint) {
      const target = this.firstOpenCenter();
      const t = ((now - this.lastInteraction) % 2200) / 2200;
      const e = t < 0.7 ? t / 0.7 : 1;
      this.hand.position.set(
        this.basket.x + (target.x - this.basket.x) * e,
        this.basket.y - 40 + (target.y - this.basket.y + 40) * e,
      );
      this.hand.alpha = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15;
    }
    if (this.pendingView && !this.drag)
      this.pendingView.view.y = -50 - Math.abs(Math.sin(now / 500)) * 10;
  }

  private down(pointerId: number, x: number, y: number): void {
    this.lastInteraction = this.now;
    if (this.drag || this.busy) return;
    const p = this.pendingView;
    if (p && Math.hypot(x - this.basket.x, y - (this.basket.y - 60)) < HIT_R * 1.6) {
      const g = p.view.getGlobalPosition();
      this.fx.addChild(p.view);
      p.view.position.set(g.x, g.y);
      this.drag = { pointerId, view: p.view, pending: p.reward, dx: g.x - x, dy: g.y - y };
      this.sound.play('tap');
      return;
    }
    const item = this.itemAt(x, y);
    if (item) {
      const view = this.views.get(item.id)!;
      this.drag = { pointerId, view, item, dx: view.x - x, dy: view.y - y };
      view.zIndex = 10_000;
    }
  }

  private moveTo(pointerId: number, x: number, y: number): void {
    const d = this.drag;
    if (!d || d.pointerId !== pointerId) return;
    this.lastInteraction = this.now;
    d.view.position.set(x + d.dx, y + d.dy);
  }

  private async up(pointerId: number, x: number, y: number): Promise<void> {
    const d = this.drag;
    if (!d || d.pointerId !== pointerId) return;
    this.drag = null;
    const fx = x + d.dx;
    const fy = y + d.dy;
    if (d.pending) return this.dropPending(d.pending, d.view, fx, fy);
    if (d.item) {
      // Elem áthelyezése a saját zónáján belül (a zónák kapacitása így nem változik).
      const rel = toRel(this.rects[d.item.zone], fx, fy);
      const pos = fromRel(this.rects[d.item.zone], rel.x, rel.y);
      d.view.position.set(pos.x, pos.y);
      d.view.zIndex = pos.y;
      await this.cb
        .move(d.item.id, rel.x, rel.y)
        .catch(() => this.state && this.render(this.state));
    }
  }

  private cancel(pointerId: number): void {
    const d = this.drag;
    if (!d || d.pointerId !== pointerId) return;
    this.drag = null;
    if (d.pending) this.flyBack(d.view);
    else if (this.state) this.render(this.state);
  }

  private async dropPending(
    reward: PendingReward,
    view: Container,
    x: number,
    y: number,
  ): Promise<void> {
    const zone = zoneAt(this.rects, x, y);
    const state = this.state;
    if (!zone || !state || !state.unlockedZones.includes(zone) || isZoneFull(state, zone))
      return this.flyBack(view);
    const rel = toRel(this.rects[zone], x, y);
    this.busy = true;
    try {
      const { state: next, unlocked } = await this.cb.place(reward.id, zone, rel.x, rel.y);
      view.destroy({ children: true });
      this.pendingView = null;
      this.render(next);
      this.celebrate(reward.id, unlocked);
    } catch {
      this.flyBack(view);
    } finally {
      this.busy = false;
      this.lastInteraction = this.now;
    }
  }

  private flyBack(view: Container): void {
    const from = { x: view.x, y: view.y };
    const to = { x: this.basket.x, y: this.basket.y - 50 };
    this.tween(
      450,
      (t) => {
        const e = 1 - (1 - t) * (1 - t);
        view.position.set(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
      },
      () => {
        this.basket.addChild(view);
        view.position.set(0, -50);
      },
    );
  }

  private showPending(reward: PendingReward | null, count: number): void {
    if (this.drag?.pending) return;
    if (this.pendingView?.reward.id !== reward?.id) {
      this.pendingView?.view.destroy({ children: true });
      this.pendingView = null;
      if (reward) {
        const view = createWorldItem(reward.kind, reward.variant);
        view.position.set(0, -50);
        this.basket.addChild(view);
        this.pendingView = { reward, view };
        this.lastInteraction = this.now;
      }
    }
    this.drawBasket(count);
  }

  private basketFill = new Graphics();
  private drawBasket(count = this.state?.pendingRewards.length ?? 0): void {
    if (!this.basketFill.parent) this.basket.addChildAt(this.basketFill, 0);
    const g = this.basketFill.clear();
    // Több várakozó jutalomnál kis bimbók a kosár peremén (szám helyett).
    for (let i = 1; i < Math.min(count, 5); i++)
      g.circle(-50 + i * 20, -40, 9)
        .fill(0xe8768f)
        .stroke({ width: 2.5, color: INK });
    g.roundRect(-70, -40, 140, 50, 18).fill(0xb07a3e).stroke({ width: 4, color: 0x5e3b1f });
    g.moveTo(-55, -40).quadraticCurveTo(0, -110, 55, -40).stroke({ width: 6, color: 0x5e3b1f });
  }

  private drawFog(): void {
    for (const id of ZONE_ORDER) {
      let f = this.fogs.get(id);
      if (!f) {
        f = new Container();
        this.fogs.set(id, f);
        this.fog.addChild(f);
      }
      f.removeChildren().forEach((c) => c.destroy());
      const r = this.rects[id];
      const g = new Graphics()
        .roundRect(r.x, r.y, r.width, r.height, 28)
        .fill(LOCKED)
        .stroke({ width: 4, color: INK });
      // Zárt zóna: átlátszatlan, éles felhők (nem áttetsző köd, ami elmosódottnak hat).
      for (let i = 0; i < 3; i++) {
        const cx = r.x + r.width * (0.25 + i * 0.25);
        const cy = r.y + r.height * (0.35 + (i % 2) * 0.25);
        g.circle(cx, cy, 34)
          .circle(cx + 30, cy + 6, 26)
          .circle(cx - 30, cy + 8, 24)
          .fill(0xffffff);
      }
      f.addChild(g);
    }
  }

  private placeView(view: Container, item: WorldItem): void {
    const p = fromRel(this.rects[item.zone], item.x, item.y);
    view.position.set(p.x, p.y);
    view.zIndex = p.y;
  }

  private itemAt(x: number, y: number): WorldItem | null {
    let best: WorldItem | null = null;
    let bestD = HIT_R;
    for (const item of this.state?.items ?? []) {
      const v = this.views.get(item.id);
      if (!v) continue;
      const d = Math.hypot(x - v.x, y - (v.y - 40));
      if (d < bestD) {
        best = item;
        bestD = d;
      }
    }
    return best;
  }

  private firstOpenCenter(): { x: number; y: number } {
    const s = this.state;
    const id =
      ZONE_ORDER.find((z) => s?.unlockedZones.includes(z) && !isZoneFull(s, z)) ?? 'meadow';
    return fromRel(this.rects[id], 0.5, 0.55);
  }

  private sparkles(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const s = createSparkle();
      const a = (i / 6) * Math.PI * 2;
      this.fx.addChild(s);
      this.tween(
        700,
        (t) => {
          s.position.set(x + Math.cos(a) * 70 * t, y + Math.sin(a) * 70 * t);
          s.alpha = 1 - t;
        },
        () => s.destroy(),
      );
    }
  }

  private tween(ms: number, fn: (t: number) => void, done?: () => void): void {
    this.tweens.push({ start: this.now, ms, fn, done });
  }
}
