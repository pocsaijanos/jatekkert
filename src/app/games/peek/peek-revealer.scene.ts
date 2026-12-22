import { BUSH } from '../../art/figures';
import { Rect } from '../../core/input/pointer-router';
import { COOP_OUTRO_MS } from '../../domain/peek/peek-feed.coop';
import { CoopAnimal, Gesture } from '../../domain/peek/peek.types';
import { Animal, createAnimal, paper } from '../shared/paper';
import { PaperScene } from '../shared/paper-scene';
import { COOP_ANIMAL_SIZE } from './peek.layout';

const BUSH_SCALE = 1.7;
/** A 2 évesnek nagyvonalú célterület a bokor körül. */
const BUSH_HIT_R = 210;

/** A felfedő oldal rajza: nagy bokor, amiből előbújik és jobbra elsétál az állat. */
export class PeekRevealerScene extends PaperScene {
  private readonly bush = paper(BUSH);
  private readonly animals = {
    bunny: createAnimal('bunny'),
    bear: createAnimal('bear'),
    hedgehog: createAnimal('hedgehog'),
  };
  private walking: { readonly animal: Animal; readonly asleep: boolean } | null = null;
  private pointing = true;
  private wiggleUntil = 0;
  private wiggleStrength = 0;

  constructor(
    readBounds: () => Rect,
    private readonly gesture: Gesture,
  ) {
    super(readBounds);
    this.bush.scale.set(BUSH_SCALE);
    [...Object.values(this.animals).map((a) => a.root), this.bush].forEach((c, i) =>
      this.root.addChildAt(c, i + 1),
    );
  }

  onBush(x: number, y: number): boolean {
    return Math.hypot(x - this.bush.x, y - (this.bush.y - 90)) < BUSH_HIT_R;
  }

  reveal({ kind, stimulus }: CoopAnimal): void {
    this.pointing = false;
    const animal = this.animals[kind];
    animal.reset();
    animal.root.scale.set(COOP_ANIMAL_SIZE);
    animal.setAwake(stimulus === 'go');
    animal.root.visible = true;
    this.walking = { animal, asleep: stimulus === 'nogo' };
  }

  /** A sáv első fele (0..0,5) ezen az oldalon látszik: előbújás, majd séta a jobb szélig. */
  walk(progress: number): void {
    if (!this.walking) return;
    const { animal, asleep } = this.walking;
    if (progress >= 0.5) {
      animal.root.visible = this.zzz.visible = false;
      this.walking = null;
      return;
    }
    const rise = Math.min(progress / 0.15, 1);
    const walk = Math.max(0, (progress - 0.15) / 0.35);
    const endX = this.bounds.x + this.bounds.width + 130;
    animal.root.position.set(
      this.bush.x + (endX - this.bush.x) * walk,
      this.ground + 24 - Math.sin(rise * Math.PI * 0.5) * 80 * (1 - walk) + 300 * (1 - rise),
    );
    animal.body.y = walk > 0 ? -Math.abs(Math.sin(this.tweens.now / 120)) * 10 : 0;
    if (asleep) this.showZzz(animal);
  }

  wiggle(ms: number, strength: number): void {
    this.wiggleUntil = this.tweens.now + ms;
    this.wiggleStrength = strength;
  }

  outro(): void {
    this.pointing = false;
    this.root.setChildIndex(this.bush, 1); // a táncolók a bokor előtt
    this.dance([this.animals.bunny, this.animals.hedgehog], COOP_OUTRO_MS);
  }

  protected onLayout(): void {
    this.bush.position.set(this.bounds.x + this.bounds.width * 0.42, this.ground + 34);
  }

  protected override onUpdate(now: number): void {
    this.bush.rotation = now < this.wiggleUntil ? Math.sin(now / 45) * this.wiggleStrength : 0;
    // Utasítás szöveg helyett: a kéz a bokorra mutat (koppintás) vagy átsöpör rajta.
    this.hand.visible = this.pointing;
    const swipe = this.gesture === 'swipe' ? Math.sin(now / 400) * 90 : 0;
    this.hand.position.set(
      this.bush.x + 20 + swipe,
      this.bush.y - 110 + Math.abs(Math.sin(now / 300)) * 30,
    );
  }
}
