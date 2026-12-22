import { RoundTiming } from '../../domain/model';
import { PeekFeedCoop } from '../../domain/peek/peek-feed.coop';
import { GESTURES, Gesture, PeekRevealerResult } from '../../domain/peek/peek.types';
import { BaseGame } from '../shared/base-game';
import { RevealInput } from '../shared/reveal-input';
import { PeekRevealerScene } from './peek-revealer.scene';

/**
 * Kukucs-Etetés, bal oldal (2 éves): ok–okozat. Koppintásra, később söprésre előbújik egy állat a
 * bokorból, és átsétál a testvérhez. Nincs rossz mozdulat: ha épp úton van egy állat, a bokor csak
 * megrezzen.
 */
export class PeekRevealerGame extends BaseGame<PeekRevealerResult> {
  readonly id = 'peek-reveal';
  private input!: RevealInput;

  constructor(
    private readonly coop: PeekFeedCoop,
    private readonly gesture: Gesture,
  ) {
    super();
  }

  protected onStart(): void {
    const { ctx, coop } = this;
    const scene = new PeekRevealerScene(() => ctx.bounds, this.gesture);
    ctx.stage.addChild(scene.root);
    scene.relayout();
    this.input = new RevealInput(this.gesture, {
      hits: (x, y) => scene.onBush(x, y),
      fire: () => coop.reveal() ?? scene.wiggle(300, 0.05),
      touched: () => scene.wiggle(300, 0.05),
    });

    this.listen(
      ...this.input.listen(ctx.input),
      coop.events.on('revealed', (animal) => {
        scene.reveal(animal);
        ctx.sound.play('peek');
      }),
      coop.events.on('hint', () => scene.wiggle(1600, 0.1)),
      coop.events.on('outro', () => scene.outro()),
      coop.events.on('done', () => ctx.finish()),
      ctx.onFrame((_now, dt) => {
        scene.update(dt);
        scene.walk(coop.laneProgress);
      }),
    );
  }

  override pause(): void {
    this.input.clear();
  }

  protected result(timing: RoundTiming): PeekRevealerResult {
    return {
      gameId: 'peek-reveal',
      ...timing,
      level: GESTURES.indexOf(this.gesture),
      completed: this.coop.isDone,
      levelUp: false,
      reveals: this.coop.reveals,
      hints: this.coop.hints,
    };
  }
}
