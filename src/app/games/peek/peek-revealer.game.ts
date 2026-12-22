import { RoundTiming } from '../../domain/model';
import { PeekFeedCoop } from '../../domain/peek/peek-feed.coop';
import { GESTURES, Gesture, PeekRevealerResult } from '../../domain/peek/peek.types';
import { BaseGame } from '../shared/base-game';
import { PeekRevealerScene } from './peek-revealer.scene';

const SWIPE_PX = 70;

/**
 * Kukucs-Etetés, bal oldal (2 éves): ok–okozat. Koppintásra, később söprésre előbújik egy állat a
 * bokorból, és átsétál a testvérhez. Nincs rossz mozdulat: ha épp úton van egy állat, a bokor csak
 * megrezzen.
 */
export class PeekRevealerGame extends BaseGame<PeekRevealerResult> {
  readonly id = 'peek-reveal';
  private readonly swipes = new Map<number, number>();
  private scene!: PeekRevealerScene;

  constructor(
    private readonly coop: PeekFeedCoop,
    private readonly gesture: Gesture,
  ) {
    super();
  }

  protected onStart(): void {
    const { ctx, coop } = this;
    const scene = (this.scene = new PeekRevealerScene(() => ctx.bounds, this.gesture));
    ctx.stage.addChild(scene.root);
    scene.relayout();

    this.listen(
      ctx.input.on('down', (e) => {
        if (!scene.onBush(e.x, e.y)) return;
        if (this.gesture === 'tap') this.tryReveal();
        else this.swipes.set(e.pointerId, e.x);
      }),
      ctx.input.on('move', (e) => {
        const x0 = this.swipes.get(e.pointerId);
        if (x0 === undefined || Math.abs(e.x - x0) <= SWIPE_PX) return;
        this.swipes.delete(e.pointerId);
        this.tryReveal();
      }),
      // Söprés helyett csak megérintette: a bokor erre is megrezzen, ok–okozat nélkül nem marad.
      ctx.input.on('up', (e) => this.swipes.delete(e.pointerId) && scene.wiggle(300, 0.05)),
      ctx.input.on('cancel', (e) => this.swipes.delete(e.pointerId)),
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
    this.swipes.clear();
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

  private tryReveal(): void {
    if (!this.coop.reveal()) this.scene.wiggle(300, 0.05);
  }
}
