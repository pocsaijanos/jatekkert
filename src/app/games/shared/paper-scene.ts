import { Container } from 'pixi.js';
import { CARROT, HAND, SPARKLE, ZZZ } from '../../art/figures';
import { groundY, landscape } from '../../art/landscape';
import { Rect } from '../../core/input/pointer-router';
import { Animal, paper } from './paper';
import { Tweener } from './tweener';

/**
 * Minden jelenet alapja: rétegzett táj, effektréteg, mutató kéz, animációk és az átméretezés
 * figyelése. A jelenet csak rajzol; a szabályok a domainben vannak.
 */
export abstract class PaperScene {
  readonly root = new Container();
  protected readonly tweens = new Tweener();
  protected readonly back = new Container();
  protected readonly fx = new Container();
  protected readonly hand = paper(HAND);
  protected readonly zzz = paper(ZZZ);
  protected bounds: Rect = { x: 0, y: 0, width: 0, height: 0 };
  protected ground = 0;

  constructor(private readonly readBounds: () => Rect) {
    this.root.addChild(this.back, this.fx);
    this.fx.addChild(this.zzz, this.hand);
    this.zzz.visible = this.hand.visible = false;
  }

  /** A jelenet elemeinek elhelyezése; induláskor és minden átméretezéskor lefut. */
  protected abstract onLayout(): void;
  /** Képkockánkénti rajz, az animációk után. */
  protected onUpdate(_now: number): void {
    /* alapból nincs */
  }

  update(dtMs: number): void {
    this.relayout();
    this.tweens.update(dtMs);
    if (this.zzz.visible) this.zzz.alpha = 0.75 + 0.25 * Math.sin(this.tweens.now / 300);
    this.onUpdate(this.tweens.now);
  }

  /** A játék indulásakor is hívandó, hogy az első esemény már kész elrendezést találjon. */
  relayout(): void {
    const b = this.readBounds();
    const p = this.bounds;
    if (b.x === p.x && b.y === p.y && b.width === p.width && b.height === p.height) return;
    this.bounds = { x: b.x, y: b.y, width: b.width, height: b.height };
    this.ground = groundY(b);
    for (const c of this.back.removeChildren()) c.destroy({ children: true });
    this.back.addChild(paper(landscape(b)));
    this.onLayout();
  }

  /** Az előtérben álló figurák talpvonala. */
  protected get frontY(): number {
    return this.ground + this.bounds.height * 0.1;
  }

  protected burst(x: number, y: number, radius = 90): void {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const s = paper(SPARKLE);
      const a = (i / n) * Math.PI * 2;
      s.position.set(x, y);
      this.fx.addChild(s);
      this.tweens.run(
        700,
        (t) => {
          s.position.set(x + Math.cos(a) * radius * t, y + Math.sin(a) * radius * t);
          s.rotation = t * 2;
          s.alpha = 1 - t * t;
        },
        () => s.destroy({ children: true }),
      );
    }
  }

  /** Etetés: a répa elfogy, az állat örömében ugrik. */
  protected feedAnimal(a: Animal): void {
    const carrot = paper(CARROT);
    const k = a.root.scale.x;
    carrot.position.set(a.root.x + 34 * k, a.root.y - 78 * k);
    carrot.rotation = 0.9;
    this.fx.addChild(carrot);
    this.tweens.run(
      550,
      (t) => {
        carrot.scale.set(k * (1 - t * 0.7));
        a.body.y = -Math.sin(t * Math.PI) * 34;
      },
      () => carrot.destroy({ children: true }),
    );
    this.burst(a.root.x, a.root.y - 130 * k, 90 * k);
  }

  /** Az alvó állat nyújtózik és visszaalszik: vicces, nem „rossz”. */
  protected stretchAnimal(a: Animal): void {
    this.tweens.run(650, (t) => {
      a.body.scale.y = 1 + 0.14 * Math.sin(t * Math.PI);
      a.body.rotation = 0.07 * Math.sin(t * Math.PI * 2);
    });
  }

  /** Mély, elégedett lélegzet: így látszik, hogy jó volt békén hagyni. */
  protected breatheAnimal(a: Animal): void {
    this.tweens.run(600, (t) => (a.body.scale.x = 1 + 0.05 * Math.sin(t * Math.PI)));
  }

  /** Az alvás jele az állat feje mellett. */
  protected showZzz(a: Animal): void {
    const k = a.root.scale.x;
    this.zzz.visible = true;
    this.zzz.scale.set(k);
    this.zzz.position.set(a.root.x + 56 * k, a.root.y - 190 * k);
  }

  /**
   * Záró jelenet: az állatok egymás mellett, egyszerre táncolnak a réten. Ez a kör „jutalma”: nincs
   * gyűjtés és nincs folytatásra csábítás.
   */
  protected dance(animals: readonly Animal[], ms: number): void {
    const gap = this.bounds.width / (animals.length + 1);
    animals.forEach((a, i) => {
      a.reset();
      const x = this.bounds.x + gap * (i + 1);
      const y = this.frontY;
      a.root.position.set(x, y + 260);
      a.root.scale.set(Math.min(1.5, gap / 190));
      a.root.visible = true;
      this.tweens.run(
        ms,
        (t) => {
          const beat = ((t * ms) / 420) * Math.PI;
          const fade = Math.min(1, (1 - t) * 8);
          a.root.y = y + (1 - Math.min(1, t * 10)) * 260;
          a.body.y = -Math.abs(Math.sin(beat)) * 30 * fade;
          a.body.rotation = Math.sin(beat + i) * 0.13 * fade;
        },
        () => a.body.position.set(0, 0),
      );
    });
    for (let i = 0; i < 4; i++)
      this.tweens.after((ms / 5) * (i + 0.5), () =>
        this.burst(
          this.bounds.x + this.bounds.width * (0.2 + 0.2 * i),
          this.bounds.y + this.bounds.height * (i % 2 ? 0.22 : 0.34),
          120,
        ),
      );
  }
}
