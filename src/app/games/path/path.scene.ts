import { Container, Graphics } from 'pixi.js';
import { Rect } from '../../core/input/pointer-router';
import { Point } from '../../domain/path/path.geometry';
import {
  LadybugFigure,
  createHand,
  createLadybug,
  createLadybugHome,
  createSparkle,
} from '../shared/art';

interface Tween {
  start: number;
  ms: number;
  fn: (t: number) => void;
  done?: () => void;
}

/**
 * Az Útvonal rajza: rét, földút, a katica és a háza. Csak megjelenít; a szabályok a PathTracerben
 * és a PathRoundban vannak. Elcsúszásnál nincs piros jelzés: a katica megtorpan és pislog.
 */
export class PathScene {
  readonly root = new Container();
  private readonly bg = new Graphics();
  private readonly road = new Graphics();
  private readonly progressDots = new Graphics();
  private readonly home = createLadybugHome();
  private readonly bug: LadybugFigure = createLadybug();
  private readonly hand = createHand();
  private readonly ghost: LadybugFigure = createLadybug();
  private readonly fx = new Container();
  private tweens: Tween[] = [];
  private points: readonly Point[] = [];
  private now = 0;
  private hintUntil = 0;
  private wobbleUntil = 0;
  private arrivedAt: number | null = null;
  private size = '';

  constructor(private readonly bounds: () => Rect) {
    this.ghost.root.alpha = 0.35;
    this.ghost.root.visible = false;
    this.hand.visible = false;
    this.root.addChild(
      this.bg,
      this.road,
      this.progressDots,
      this.home,
      this.ghost.root,
      this.bug.root,
      this.fx,
      this.hand,
    );
  }

  setPath(points: readonly Point[], widthPx: number): void {
    this.points = points;
    this.arrivedAt = null;
    this.bug.root.visible = true;
    this.bug.root.alpha = 1;
    this.bug.root.scale.set(1);
    const g = this.road.clear();
    if (points.length < 2) return;
    g.moveTo(points[0]!.x, points[0]!.y);
    for (const p of points) g.lineTo(p.x, p.y);
    g.stroke({ width: widthPx, color: 0xe3cfa5, cap: 'round', join: 'round' });
    // Pöttyös középvonal: a „hol menjen” vizuális jelzése.
    for (let i = 0; i < points.length; i += 6)
      g.circle(points[i]!.x, points[i]!.y, 4).fill(0xf6eedb);
    const end = points[points.length - 1]!;
    this.home.position.set(end.x, end.y + 34);
  }

  /** Haladásjelző: 5 levél, a kész útvonalaké zöld (szám nélkül). */
  setProgress(done: number, total: number): void {
    const b = this.bounds();
    const g = this.progressDots.clear();
    const gap = 46;
    const x0 = b.x + b.width / 2 - ((total - 1) * gap) / 2;
    for (let i = 0; i < total; i++)
      g.ellipse(x0 + i * gap, b.y + 44, 14, 9).fill(i < done ? 0x7fa56b : 0xe6e0d0);
  }

  update(now: number, bug: { pos: Point; heading: number; moving: boolean }): void {
    this.now = now;
    this.drawBackground();
    this.tweens = this.tweens.filter((tw) => {
      const t = Math.min((now - tw.start) / tw.ms, 1);
      tw.fn(t);
      if (t < 1) return true;
      tw.done?.();
      return false;
    });

    if (this.arrivedAt === null) {
      const wobble = now < this.wobbleUntil ? Math.sin(now / 40) * 0.25 : 0;
      this.bug.root.position.set(bug.pos.x, bug.pos.y);
      this.bug.root.rotation = bug.heading + wobble;
      this.bug.walk(now, bug.moving);
    }

    // Súgás: áttetsző katica és mutató kéz megy végig az út első részén.
    const hinting = now < this.hintUntil && this.points.length > 1 && this.arrivedAt === null;
    this.hand.visible = hinting;
    this.ghost.root.visible = hinting;
    if (hinting) {
      const t = ((now % 2400) / 2400) * 0.35;
      const i = Math.min(this.points.length - 1, Math.round(t * (this.points.length - 1)));
      const p = this.points[i]!;
      const q = this.points[Math.min(this.points.length - 1, i + 1)]!;
      this.ghost.root.position.set(p.x, p.y);
      this.ghost.root.rotation = Math.atan2(q.y - p.y, q.x - p.x);
      this.ghost.walk(now, true);
      this.hand.position.set(p.x + 6, p.y + 6);
    }
  }

  /** Mutasd meg, mit kell csinálni (bemutató vagy tétlenség után). */
  hint(ms = 4800): void {
    this.hintUntil = this.now + ms;
  }

  stopHint(): void {
    this.hintUntil = 0;
  }

  /** Az ujj lecsúszott: a katica megtorpan (finom rezdülés, hang nélkül). */
  stopped(): void {
    this.wobbleUntil = this.now + 350;
  }

  /** Hazaért: a katica besétál a házba, csillogás. */
  arrived(): void {
    this.arrivedAt = this.now;
    const from = { x: this.bug.root.x, y: this.bug.root.y };
    const door = { x: this.home.x, y: this.home.y - 20 };
    this.tween(
      700,
      (t) => {
        this.bug.root.position.set(from.x + (door.x - from.x) * t, from.y + (door.y - from.y) * t);
        this.bug.root.scale.set(1 - 0.5 * t);
        this.bug.walk(this.now, true);
      },
      () => (this.bug.root.visible = false),
    );
    this.tween(600, (t) => this.home.scale.set(1 + 0.12 * Math.sin(t * Math.PI)));
    for (let i = 0; i < 6; i++) {
      const s = createSparkle();
      const a = (i / 6) * Math.PI * 2;
      this.fx.addChild(s);
      this.tween(
        800,
        (t) => {
          s.position.set(
            this.home.x + Math.cos(a) * 90 * t,
            this.home.y - 60 + Math.sin(a) * 90 * t,
          );
          s.alpha = 1 - t;
        },
        () => s.destroy(),
      );
    }
  }

  /** A kör vége: a ház körül táncoló pöttyök. */
  outro(): void {
    for (let i = 0; i < 10; i++) {
      const s = createSparkle();
      this.fx.addChild(s);
      const b = this.bounds();
      const x = b.x + b.width * (0.1 + 0.8 * (i / 9));
      this.tween(
        1600,
        (t) => {
          s.position.set(x, b.y + b.height * (0.9 - 0.7 * t));
          s.alpha = 1 - t;
        },
        () => s.destroy(),
      );
    }
  }

  private drawBackground(): void {
    const b = this.bounds();
    const key = `${b.x},${b.y},${b.width},${b.height}`;
    if (key === this.size) return;
    this.size = key;
    this.bg.clear().rect(b.x, b.y, b.width, b.height).fill(0xd9e8c8);
    for (let i = 0; i < 14; i++) {
      const x = b.x + ((i * 97) % b.width);
      const y = b.y + b.height * 0.2 + ((i * 53) % (b.height * 0.75));
      this.bg.ellipse(x, y, 10, 5).fill(0xc7dba9);
    }
  }

  private tween(ms: number, fn: (t: number) => void, done?: () => void): void {
    this.tweens.push({ start: this.now, ms, fn, done });
  }
}
