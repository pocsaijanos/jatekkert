import { Container } from 'pixi.js';
import { NEST, TREE, TREE_SPOTS, fruitFigure } from '../../art/orchard';
import { Rect } from '../../core/input/pointer-router';
import { COOP_OUTRO_MS } from '../../domain/coop/lane-coop';
import { Fruit } from '../../domain/harvest/harvest.types';
import { Gesture } from '../../domain/peek/peek.types';
import { createAnimal, paper } from '../shared/paper';
import { PaperScene } from '../shared/paper-scene';
import { FRUIT_R, FRUIT_SIZE } from './harvest.layout';

const HANGING_SIZE = 0.62;
/** A sáv bal oldali felének ekkora része a hullás, a többi gurulás. */
const FALL = 0.38;

/** A fa oldala: a kör összes gyümölcse a fán lóg, így a fogyásuk mutatja a haladást, szám nélkül. */
export class HarvestShakerScene extends PaperScene {
  private readonly tree = new Container();
  private readonly hanging: { readonly fruit: Container; readonly nest: Container }[];
  private readonly rolling = new Container();
  private readonly animals = [createAnimal('hedgehog'), createAnimal('bunny')];
  private active: {
    readonly fruit: Container;
    readonly fromX: number;
    readonly fromY: number;
  } | null = null;
  private pointing = true;
  private next = 0;
  private shakeUntil = 0;
  private shakeStrength = 0;
  private hintUntil = 0;

  constructor(
    readBounds: () => Rect,
    fruits: readonly Fruit[],
    private readonly gesture: Gesture,
  ) {
    super(readBounds);
    this.tree.addChild(paper(TREE));
    this.hanging = fruits.map((f, i) => {
      const fruit = paper(fruitFigure(f.shape, f.color));
      const nest = paper(NEST);
      const [x, y] = TREE_SPOTS[i % TREE_SPOTS.length]!;
      fruit.position.set(x, y);
      nest.position.set(x, y);
      fruit.scale.set(HANGING_SIZE);
      this.tree.addChild(nest, fruit);
      return { fruit, nest };
    });
    [this.tree, this.rolling, ...this.animals.map((a) => a.root)].forEach((c, i) =>
      this.root.addChildAt(c, i + 1),
    );
  }

  /** A 2 évesnek az egész fa célterület, a törzsével együtt. */
  onTree(x: number, y: number): boolean {
    return Math.abs(x - this.tree.x) < 225 && y > this.tree.y - 520 && y < this.tree.y + 40;
  }

  reveal(): void {
    this.pointing = false;
    this.shake(500, 0.035);
    const hanging = this.hanging[this.next++];
    if (!hanging) return;
    const { fruit, nest } = hanging;
    // A gyümölccsel a fészek is eltűnik, a lombon nem marad „lyuk”.
    this.tweens.run(
      300,
      (t) => nest.scale.set(1 - t),
      () => (nest.visible = false),
    );
    const from = this.root.toLocal(fruit.getGlobalPosition());
    this.rolling.addChild(fruit);
    this.active = { fruit, fromX: from.x, fromY: from.y };
    fruit.position.set(from.x, from.y);
    fruit.rotation = 0;
  }

  /** A sáv első fele (0..0,5): lehull, pattan egyet, és kigurul a jobb szélen. */
  roll(progress: number): void {
    if (!this.active) return;
    const { fruit, fromX, fromY } = this.active;
    const q = progress / 0.5;
    // A sáv 0-ra ugrik, ha a testvér közben már döntött: ekkor is végeztünk.
    if (q >= 1 || progress === 0) {
      if (q >= 1) {
        fruit.destroy({ children: true });
        this.active = null;
      }
      return;
    }
    const groundY = this.frontY - FRUIT_R;
    const fall = Math.min(q / FALL, 1);
    const roll = Math.max(0, (q - FALL) / (1 - FALL));
    const endX = this.bounds.x + this.bounds.width + FRUIT_R + 20;
    const bounce = roll > 0 && roll < 0.4 ? Math.sin((roll / 0.4) * Math.PI) * 46 : 0;
    const x = fromX + (endX - fromX) * roll;
    fruit.position.set(x, fromY + (groundY - fromY) * fall * fall - bounce);
    fruit.rotation = (x - fromX) / FRUIT_R;
    fruit.scale.set(HANGING_SIZE + (FRUIT_SIZE - HANGING_SIZE) * fall);
  }

  shake(ms: number, strength: number): void {
    this.shakeUntil = this.tweens.now + ms;
    this.shakeStrength = strength;
  }

  /** Segítés: a fa és a következő gyümölcs megmozdul. */
  hint(): void {
    this.shake(1600, 0.025);
    this.hintUntil = this.tweens.now + 1600;
  }

  outro(): void {
    this.pointing = false;
    this.dance(this.animals, COOP_OUTRO_MS);
  }

  protected onLayout(): void {
    this.tree.position.set(this.bounds.x + this.bounds.width * 0.45, this.ground + 34);
  }

  protected override onUpdate(now: number): void {
    this.tree.rotation = now < this.shakeUntil ? Math.sin(now / 45) * this.shakeStrength : 0;
    const next = this.hanging[this.next]?.fruit;
    if (next) next.rotation = now < this.hintUntil ? Math.sin(now / 70) * 0.5 : 0;
    this.hand.visible = this.pointing;
    const swipe = this.gesture === 'swipe' ? Math.sin(now / 400) * 90 : 0;
    this.hand.position.set(
      this.tree.x + 20 + swipe,
      this.tree.y - 200 + Math.abs(Math.sin(now / 300)) * 30,
    );
  }
}
