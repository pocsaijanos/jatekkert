import { Container } from 'pixi.js';
import {
  BASKET_BACK,
  BASKET_FRONT,
  BASKET_LABEL_Y,
  bench,
  colorLabel,
  fruitFigure,
  shapeLabel,
} from '../../art/orchard';
import { Rect } from '../../core/input/pointer-router';
import { COOP_OUTRO_MS } from '../../domain/coop/lane-coop';
import { FRUIT_COLORS, FRUIT_SHAPES, Fruit, SortRule } from '../../domain/harvest/harvest.types';
import { createAnimal, paper } from '../shared/paper';
import { PaperScene } from '../shared/paper-scene';
import { easeOut } from '../shared/tweener';
import { FRUIT_R, FRUIT_SIZE, basketAt, basketXs } from './harvest.layout';

const GRAB_R = 95;
/** Húzás közben a gyümölcs az ujj fölött van, hogy a gyerek lássa. */
const HELD_ABOVE = 26;
/** A gyümölcsök helye a kosár pereme fölött, a kosár méretében. */
const PILE = [
  [-38, -110],
  [38, -110],
  [0, -114],
  [-20, -136],
  [20, -136],
  [0, -158],
] as const;

interface Basket {
  readonly root: Container;
  readonly pile: Container;
  readonly label: Container;
}

/** A kosarak oldala: balról begurul a gyümölcs, a gyerek a kosárba húzza. */
export class HarvestSorterScene extends PaperScene {
  private readonly baskets: Basket[];
  private readonly stand = new Container();
  private readonly bench = new Container();
  private readonly front = new Container();
  private readonly animals = [createAnimal('bear'), createAnimal('hedgehog')];
  private fruit: Container | null = null;
  private state: 'rolling' | 'free' | 'held' | 'returning' = 'rolling';
  private help: { readonly basket: number; readonly start: number } | null = null;
  private size = 1;

  constructor(readBounds: () => Rect, count: number, rule: SortRule) {
    super(readBounds);
    this.baskets = Array.from({ length: count }, () => {
      const basket = { root: new Container(), pile: new Container(), label: new Container() };
      basket.label.y = BASKET_LABEL_Y;
      basket.root.addChild(paper(BASKET_BACK), basket.pile, paper(BASKET_FRONT), basket.label);
      this.stand.addChild(basket.root);
      return basket;
    });
    this.setLabels(rule);
    [this.bench, this.stand, ...this.animals.map((a) => a.root), this.front].forEach((c, i) =>
      this.root.addChildAt(c, i + 1),
    );
  }

  expect(f: Fruit): void {
    this.fruit = paper(fruitFigure(f.shape, f.color));
    this.fruit.scale.set(FRUIT_SIZE);
    this.fruit.visible = false;
    this.front.addChild(this.fruit);
    this.state = 'rolling';
  }

  /** A sáv második fele (0,5..1): begurul a bal szélen, és középen megáll. */
  roll(progress: number): void {
    if (!this.fruit || this.state !== 'rolling') return;
    const q = Math.max(0, (progress - 0.5) / 0.5);
    const from = this.bounds.x - FRUIT_R - 20;
    const x = from + (this.homeX - from) * easeOut(q);
    this.fruit.visible = q > 0;
    this.fruit.position.set(x, this.homeY);
    this.fruit.rotation = (x - this.homeX) / FRUIT_R;
  }

  arrived(): void {
    this.state = 'free';
    this.settle();
  }

  grab(x: number, y: number): boolean {
    const f = this.fruit;
    if (!f || this.state !== 'free' || Math.hypot(x - f.x, y - f.y) > GRAB_R) return false;
    this.state = 'held';
    this.stopHelp();
    f.scale.set(FRUIT_SIZE * 1.12);
    this.drag(x, y);
    return true;
  }

  drag(x: number, y: number): void {
    if (this.state === 'held') this.fruit?.position.set(x, y - HELD_ABOVE);
  }

  /** Az elengedés helye szerinti kosár, vagy null, ha a gyümölcs maradjon a földön. */
  dropTarget(): number | null {
    const f = this.fruit;
    if (!f || this.state !== 'held') return null;
    return basketAt(this.bounds, this.baskets.length, this.homeY, f.x, f.y);
  }

  /** Visszagurul a helyére. Nincs hibajelzés: a látvány ugyanaz, mintha csak letette volna. */
  sendHome(): void {
    const f = this.fruit;
    if (!f || this.state === 'returning' || this.state === 'rolling') return;
    this.state = 'returning';
    const { x, y } = f.position;
    this.tweens.run(
      450,
      (t) => {
        const k = easeOut(t);
        f.position.set(
          x + (this.homeX - x) * k,
          y + (this.homeY - y) * k - Math.sin(t * Math.PI) * 40,
        );
        f.rotation = ((x - this.homeX) / FRUIT_R) * (1 - k);
      },
      () => {
        this.state = 'free';
        this.settle();
      },
    );
  }

  /** A jó kosárba kerül: beleugrik, a kosár rugózik. */
  collect(index: number): void {
    const f = this.fruit;
    const basket = this.baskets[index];
    if (!f || !basket) return;
    this.stopHelp();
    this.fruit = null;
    const [px, py] = PILE[basket.pile.children.length % PILE.length]!;
    const from = { x: f.x, y: f.y };
    const to = { x: basket.root.x + px * this.size, y: basket.root.y + py * this.size };
    this.tweens.run(
      320,
      (t) => {
        f.position.set(
          from.x + (to.x - from.x) * t,
          from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 60,
        );
        f.scale.set(FRUIT_SIZE + (0.62 * this.size - FRUIT_SIZE) * t);
      },
      () => {
        basket.pile.addChildAt(f, 0);
        f.position.set(px, py);
        f.scale.set(0.62);
        this.bounce(basket);
        this.burst(to.x, to.y - 20, 80);
      },
    );
  }

  /** Segítés: a kéz a gyümölcstől a jó kosárig megmutatja a húzást, a kosár megmozdul. */
  showHelp(basket: number): void {
    if (this.state === 'held') return;
    this.help = { basket, start: this.tweens.now };
  }

  /** Szabálycsere: a kosarak kiürülnek, és megfordul a címkéjük. */
  switchRule(rule: SortRule, ms: number): void {
    // Az utolsó gyümölcs még a kosárba ugrik, utána ürítünk.
    this.tweens.after(ms * 0.25, () => {
      for (const { pile } of this.baskets)
        for (const c of [...pile.children])
          this.tweens.run(
            500,
            (t) => (c.alpha = 1 - t),
            () => c.destroy({ children: true }),
          );
    });
    this.tweens.after(ms * 0.5, () => {
      this.tweens.run(
        250,
        (t) => this.baskets.forEach((b) => (b.label.scale.x = 1 - t)),
        () => {
          this.setLabels(rule);
          this.tweens.run(250, (t) => this.baskets.forEach((b) => (b.label.scale.x = t)));
          this.baskets.forEach((b) => this.bounce(b));
        },
      );
    });
  }

  /** Záró jelenet: az állatok táncolnak, és sorban megkapják a kosarak tartalmát. */
  outro(): void {
    this.dance(this.animals, COOP_OUTRO_MS);
    // Az utolsó gyümölcs addigra a kosárban van.
    this.tweens.after(900, () => {
      const fruits = this.baskets.flatMap((b) => b.pile.children.map((c) => ({ c, b })));
      fruits.forEach(({ c, b }, i) =>
        this.tweens.after(i * 220, () => {
          const eater = this.animals[i % this.animals.length]!.root;
          const from = { x: b.root.x + c.x * this.size, y: b.root.y + c.y * this.size };
          this.front.addChild(c);
          this.tweens.run(
            450,
            (t) => {
              const toY = eater.y - 90 * eater.scale.y;
              c.position.set(
                from.x + (eater.x - from.x) * t,
                from.y + (toY - from.y) * t - Math.sin(t * Math.PI) * 90,
              );
              c.scale.set(0.62 * this.size * (1 - 0.6 * t));
            },
            () => c.destroy({ children: true }),
          );
        }),
      );
    });
  }

  protected onLayout(): void {
    const xs = basketXs(this.bounds, this.baskets.length);
    this.size = Math.min(1.25, this.bounds.width / this.baskets.length / 185);
    this.baskets.forEach(({ root }, i) => {
      root.position.set(xs[i]!, this.ground - this.bounds.height * 0.14);
      root.scale.set(this.size);
    });
    const top = this.ground - this.bounds.height * 0.14;
    for (const c of this.bench.removeChildren()) c.destroy({ children: true });
    this.bench.addChild(paper(bench(this.bounds.width - 24, this.ground + 16 - top)));
    this.bench.position.set(this.bounds.x + this.bounds.width / 2, top - 6);
    if (this.state === 'free') this.settle();
  }

  protected override onUpdate(now: number): void {
    const h = this.help;
    if (!h || !this.fruit || this.state === 'held') {
      this.hand.visible = false;
      return;
    }
    const t = (now - h.start) / 1500;
    if (t >= 2) return this.stopHelp();
    const basket = this.baskets[h.basket]!.root;
    const k = easeOut(Math.min(1, (t % 1) * 1.3));
    this.hand.visible = true;
    this.hand.position.set(
      this.homeX + (basket.x - this.homeX) * k,
      this.homeY + (basket.y - 60 * this.size - this.homeY) * k,
    );
    basket.rotation = Math.sin(now / 60) * 0.05;
  }

  private stopHelp(): void {
    if (this.help) this.baskets[this.help.basket]!.root.rotation = 0;
    this.help = null;
    this.hand.visible = false;
  }

  private settle(): void {
    this.fruit?.position.set(this.homeX, this.homeY);
    this.fruit?.scale.set(FRUIT_SIZE);
    if (this.fruit) this.fruit.rotation = 0;
  }

  private bounce({ root }: Basket): void {
    this.tweens.run(300, (t) => {
      const k = Math.sin(t * Math.PI);
      root.scale.set(this.size * (1 + 0.06 * k), this.size * (1 - 0.08 * k));
    });
  }

  private setLabels(rule: SortRule): void {
    this.baskets.forEach(({ label }, i) => {
      for (const c of label.removeChildren()) c.destroy({ children: true });
      const figure = paper(
        rule === 'color' ? colorLabel(FRUIT_COLORS[i]!) : shapeLabel(FRUIT_SHAPES[i]!),
      );
      if (rule === 'shape') figure.scale.set(0.66);
      label.addChild(figure);
    });
  }

  private get homeX(): number {
    return this.bounds.x + this.bounds.width / 2;
  }

  private get homeY(): number {
    return this.frontY - FRUIT_R;
  }
}
