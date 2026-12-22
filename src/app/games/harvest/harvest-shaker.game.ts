import { HarvestCoop } from '../../domain/harvest/harvest.coop';
import { HarvestShakerResult } from '../../domain/harvest/harvest.types';
import { RoundTiming } from '../../domain/model';
import { GESTURES, Gesture } from '../../domain/peek/peek.types';
import { BaseGame } from '../shared/base-game';
import { RevealInput } from '../shared/reveal-input';
import { HarvestShakerScene } from './harvest-shaker.scene';

/**
 * Almaszüret, bal oldal (2 éves): ok–okozat. Koppintásra vagy söprésre lehullik egy gyümölcs, és
 * átgurul a testvérhez. Ha épp úton van egy, a fa csak megrezzen.
 */
export class HarvestShakerGame extends BaseGame<HarvestShakerResult> {
  readonly id = 'harvest-shake';
  private input!: RevealInput;

  constructor(
    private readonly coop: HarvestCoop,
    private readonly gesture: Gesture,
  ) {
    super();
  }

  protected onStart(): void {
    const { ctx, coop } = this;
    const scene = new HarvestShakerScene(() => ctx.bounds, coop.fruits, this.gesture);
    ctx.stage.addChild(scene.root);
    scene.relayout();
    this.input = new RevealInput(this.gesture, {
      hits: (x, y) => scene.onTree(x, y),
      fire: () => coop.reveal() ?? scene.shake(300, 0.015),
      touched: () => scene.shake(300, 0.015),
    });

    this.listen(
      ...this.input.listen(ctx.input),
      coop.events.on('revealed', () => {
        scene.reveal();
        ctx.sound.play('peek');
      }),
      coop.events.on('hint', () => scene.hint()),
      coop.events.on('outro', () => scene.outro()),
      coop.events.on('done', () => ctx.finish()),
      ctx.onFrame((_now, dt) => {
        scene.update(dt);
        scene.roll(coop.laneProgress);
      }),
    );
  }

  override pause(): void {
    this.input.clear();
  }

  protected result(timing: RoundTiming): HarvestShakerResult {
    return {
      gameId: 'harvest-shake',
      ...timing,
      level: GESTURES.indexOf(this.gesture),
      completed: this.coop.isDone,
      levelUp: false,
      reveals: this.coop.reveals,
      hints: this.coop.hints,
    };
  }
}
