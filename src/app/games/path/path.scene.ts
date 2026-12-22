import { Container, Graphics } from 'pixi.js';
import { LADYBUG, LADYBUG_HOME, LEAF_DONE, LEAF_TODO } from '../../art/figures';
import { SHADOWS } from '../../art/figure';
import { PALETTE } from '../../art/palette';
import { Rect } from '../../core/input/pointer-router';
import { Point } from '../../domain/path/path.geometry';
import { PATH_OUTRO_MS } from '../../domain/path/path.round';
import { paper } from '../shared/paper';
import { PaperScene } from '../shared/paper-scene';
import { easeOut } from '../shared/tweener';

/** A család helye a ház körül a záró jelenetben (a képernyő bal felé esik, ott van hely). */
const FAMILY: readonly (readonly [dx: number, dy: number])[] = [
  [-120, 20],
  [-165, -65],
  [-125, -150],
  [-35, -190],
];

export interface BugPose {
  readonly pos: Point;
  readonly heading: number;
  readonly moving: boolean;
}

/**
 * Az Útvonal rajza: papírból vágott út, a katica és a háza. Elcsúszásnál nincs piros jelzés: a
 * katica megtorpan.
 */
export class PathScene extends PaperScene {
  private readonly road = new Graphics();
  private readonly leaves = new Container();
  private readonly home = paper(LADYBUG_HOME);
  private readonly bug = paper(LADYBUG);
  private readonly ghost = paper(LADYBUG);
  private readonly family = new Container();
  private points: readonly Point[] = [];
  private hintUntil = 0;
  private wobbleUntil = 0;
  private atHome = false;
  private progress = { done: 0, total: 0 };

  constructor(
    readBounds: () => Rect,
    private readonly onResize: () => void,
  ) {
    super(readBounds);
    this.ghost.alpha = 0.6;
    this.ghost.visible = false;
    [this.road, this.leaves, this.home, this.family, this.ghost, this.bug].forEach((c, i) =>
      this.root.addChildAt(c, i + 1),
    );
  }

  setPath(points: readonly Point[], width: number): void {
    this.points = points;
    this.atHome = false;
    this.bug.visible = true;
    this.bug.scale.set(1);
    const trace = (dx: number, dy: number) => {
      this.road.moveTo(points[0]!.x + dx, points[0]!.y + dy);
      for (const p of points) this.road.lineTo(p.x + dx, p.y + dy);
      return this.road;
    };
    const line = { width, cap: 'round', join: 'round' } as const;
    this.road.clear();
    for (const s of SHADOWS) trace(s.dx, s.dy).stroke({ ...line, color: 0, alpha: s.alpha });
    trace(0, 0).stroke({ ...line, color: PALETTE.creamShade });
    // Pöttyös középvonal: a „hol menjen” vizuális jelzése.
    for (let i = 4; i < points.length - 6; i += 6)
      this.road.circle(points[i]!.x, points[i]!.y, 4.5).fill(PALETTE.brown);
    const end = points.at(-1)!;
    this.home.position.set(end.x, end.y + 34);
  }

  /** Haladásjelző szám nélkül: a kész útvonal helyén a pötty levéllé nő. */
  setProgress(done: number, total: number): void {
    this.progress = { done, total };
    for (const c of this.leaves.removeChildren()) c.destroy({ children: true });
    const gap = 56;
    const x0 = this.bounds.x + this.bounds.width / 2 - ((total - 1) * gap) / 2;
    for (let i = 0; i < total; i++) {
      const leaf = paper(i < done ? LEAF_DONE : LEAF_TODO);
      leaf.position.set(x0 + i * gap, this.bounds.y + 48);
      this.leaves.addChild(leaf);
    }
  }

  moveBug({ pos, heading, moving }: BugPose): void {
    if (this.atHome) return;
    const now = this.tweens.now;
    const wobble = now < this.wobbleUntil ? Math.sin(now / 40) * 0.25 : 0;
    const waddle = moving ? Math.sin(now / 70) * 0.09 : 0;
    this.bug.position.set(pos.x, pos.y);
    this.bug.rotation = heading + wobble + waddle;
  }

  /** Mutasd meg, mit kell csinálni (bemutató vagy tétlenség után). */
  hint(ms = 4800): void {
    this.hintUntil = this.tweens.now + ms;
  }

  stopHint(): void {
    this.hintUntil = 0;
  }

  /** Az ujj lecsúszott: a katica megtorpan (finom rezdülés, hang nélkül). */
  stopped(): void {
    this.wobbleUntil = this.tweens.now + 350;
  }

  /** Hazaért: a katica besétál a házba. */
  arrived(): void {
    this.atHome = true;
    this.stopHint();
    const from = { x: this.bug.x, y: this.bug.y };
    const door = { x: this.home.x, y: this.home.y - 20 };
    this.tweens.run(
      700,
      (t) => {
        this.bug.position.set(from.x + (door.x - from.x) * t, from.y + (door.y - from.y) * t);
        this.bug.scale.set(1 - 0.5 * t);
      },
      () => (this.bug.visible = !this.atHome),
    );
    this.tweens.run(600, (t) => this.home.scale.set(1 + 0.12 * Math.sin(t * Math.PI)));
    this.burst(door.x, door.y - 40);
  }

  /** Záró jelenet: előjön a házból a katica családja, és együtt táncolnak. */
  outro(): void {
    const door = { x: this.home.x, y: this.home.y - 20 };
    const beat = 420;
    FAMILY.forEach(([dx, dy], i) => {
      const bug = paper(LADYBUG);
      const size = i === 0 ? 1 : 0.68;
      bug.scale.set(0);
      this.family.addChild(bug);
      this.tweens.after(700 + i * 260, () =>
        this.tweens.run(PATH_OUTRO_MS, (t) => {
          const ms = t * PATH_OUTRO_MS;
          const out = easeOut(Math.min(1, ms / 700));
          const a = (ms / beat) * Math.PI + i;
          bug.position.set(door.x + dx * out, door.y + dy * out - Math.abs(Math.sin(a)) * 12 * out);
          bug.rotation = Math.atan2(dy, dx) + Math.sin(a) * 0.45;
          bug.scale.set(size * (0.4 + 0.6 * out));
        }),
      );
    });
    for (let i = 0; i < 5; i++)
      this.tweens.after(900 + i * 750, () =>
        this.burst(
          this.bounds.x + this.bounds.width * (0.12 + 0.16 * i),
          this.bounds.y + this.bounds.height * (i % 2 ? 0.25 : 0.4),
          120,
        ),
      );
  }

  protected onLayout(): void {
    this.setProgress(this.progress.done, this.progress.total);
    this.onResize();
  }

  protected override onUpdate(now: number): void {
    // Súgás: áttetsző katica és mutató kéz megy végig az út első részén.
    const hinting = now < this.hintUntil && !this.atHome && this.points.length > 1;
    this.hand.visible = this.ghost.visible = hinting;
    if (!hinting) return;
    const last = this.points.length - 1;
    const i = Math.round(((now % 2400) / 2400) * 0.35 * last);
    const p = this.points[i]!;
    const q = this.points[Math.min(last, i + 1)]!;
    this.ghost.position.set(p.x, p.y);
    this.ghost.rotation = Math.atan2(q.y - p.y, q.x - p.x);
    this.hand.position.set(p.x + 6, p.y + 6);
  }
}
