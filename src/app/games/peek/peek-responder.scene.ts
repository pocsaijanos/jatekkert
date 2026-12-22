import { Rect } from '../../core/input/pointer-router';
import { COOP_OUTRO_MS } from '../../domain/peek/peek-feed.coop';
import { CoopAnimal } from '../../domain/peek/peek.types';
import { FeedbackKind } from '../../domain/statue/trial-runner';
import { Animal, createAnimal } from '../shared/paper';
import { PaperScene } from '../shared/paper-scene';
import { COOP_ANIMAL_SIZE } from './peek.layout';

const LEAVE_MS = 900;

/** A válaszoló oldal rajza: az állat balról érkezik, középen megáll, a döntés után távozik. */
export class PeekResponderScene extends PaperScene {
  private readonly animals = {
    bunny: createAnimal('bunny'),
    bear: createAnimal('bear'),
    hedgehog: createAnimal('hedgehog'),
  };
  private active: { readonly animal: Animal; readonly asleep: boolean } | null = null;

  constructor(readBounds: () => Rect) {
    super(readBounds);
    Object.values(this.animals).forEach((a, i) => this.root.addChildAt(a.root, i + 1));
  }

  expect({ kind, stimulus }: CoopAnimal): void {
    const animal = this.animals[kind];
    animal.reset();
    animal.root.scale.set(COOP_ANIMAL_SIZE);
    animal.setAwake(stimulus === 'go');
    this.active = { animal, asleep: stimulus === 'nogo' };
  }

  /** A sáv második fele (0,5..1) ezen az oldalon látszik. */
  walk(progress: number): void {
    if (!this.active) return;
    const { animal, asleep } = this.active;
    const walk = Math.max(0, (progress - 0.5) / 0.5);
    const from = this.bounds.x - 130;
    const center = this.bounds.x + this.bounds.width / 2;
    animal.root.visible = walk > 0;
    animal.root.position.set(from + (center - from) * walk, this.ground + 24);
    if (walk > 0 && walk < 1) animal.body.y = -Math.abs(Math.sin(this.tweens.now / 120)) * 10;
    if (asleep && walk > 0) this.showZzz(animal);
  }

  hitTarget(x: number, y: number): boolean {
    return !!this.active?.animal.contains(x, y);
  }

  feedback(kind: FeedbackKind): void {
    const animal = this.active?.animal;
    if (!animal) return;
    if (kind === 'feed') this.feedAnimal(animal);
    else if (kind === 'stretch') this.stretchAnimal(animal);
    else if (kind === 'calm') this.breatheAnimal(animal);
  }

  /** A megetetett állat vidáman továbbsétál, az álmos elhalványul. */
  leave(fed: boolean): void {
    const animal = this.active?.animal;
    if (!animal) return;
    this.active = null;
    this.zzz.visible = false;
    const from = animal.root.x;
    const to = this.bounds.x + this.bounds.width + 140;
    this.tweens.run(
      LEAVE_MS,
      (t) => {
        if (fed) {
          animal.root.x = from + (to - from) * t;
          animal.body.y = -Math.abs(Math.sin(t * Math.PI * 4)) * 14;
        } else animal.root.alpha = 1 - t;
      },
      () => animal.reset(),
    );
  }

  outro(): void {
    // Az utolsó állat távozását nem várjuk meg: a tánc átveszi a figurákat.
    this.tweens.clear();
    for (const a of Object.values(this.animals)) a.reset();
    this.dance([this.animals.bear, this.animals.bunny], COOP_OUTRO_MS);
  }

  protected onLayout(): void {
    /* a figurák helye képkockánként a sávból számolódik */
  }
}
