import { SoundName } from '../../core/sound/sound.service';
import { RoundTiming } from '../../domain/model';
import { StatueMachine } from '../../domain/statue/statue.machine';
import { STATUE_LEVELS, StatueResult } from '../../domain/statue/statue.types';
import { FeedbackKind } from '../../domain/statue/trial-runner';
import { BaseGame } from '../shared/base-game';
import { StatueScene } from './statue.scene';

export const FEEDBACK_SOUND: Partial<Record<FeedbackKind, SoundName>> = {
  feed: 'feed',
  stretch: 'stretch',
  calm: 'sleepHum',
};

/** Szobor (Go/No-Go): a nyuszi éhes, a maci alszik. A szabályok a StatueMachine-ben, a rajz a StatueScene-ben. */
export class StatueGame extends BaseGame<StatueResult> {
  readonly id = 'statue';
  private machine!: StatueMachine;
  private scene!: StatueScene;

  constructor(private readonly opts: { readonly level: number; readonly showIntro: boolean }) {
    super();
  }

  protected onStart(): void {
    const { ctx } = this;
    const machine = (this.machine = new StatueMachine(
      STATUE_LEVELS[this.opts.level - 1]!,
      ctx.rng,
      ctx.clock,
      { showIntro: this.opts.showIntro },
    ));
    const scene = (this.scene = new StatueScene(machine.bushes, () => ctx.bounds));
    ctx.stage.addChild(scene.root);
    scene.relayout();

    this.listen(
      machine.events.on('trial', (v) => scene.trial(v)),
      machine.events.on('step', (e) => scene.step(e.step)),
      machine.events.on('feedback', (f) => {
        scene.feedback(f.kind);
        const sound = FEEDBACK_SOUND[f.kind];
        if (sound) ctx.sound.play(sound);
      }),
      machine.events.on('phase', ({ phase }) => {
        if (phase === 'done') return ctx.finish();
        scene.phase(phase);
        if (phase === 'ruleSwitch') ctx.sound.play('ruleSwitch');
        if (phase === 'attention') ctx.sound.play('peek');
        if (phase === 'outro') ctx.sound.play('reward');
      }),
      ctx.input.on('down', (e) =>
        scene.hitTarget(e.x, e.y) ? machine.tapTarget(e.t) : machine.tapEmpty(e.t),
      ),
      ctx.onFrame((_now, dt) => {
        machine.tick(dt);
        scene.update(dt);
      }),
    );
    machine.start();
  }

  override pause(): void {
    if (this.machine.pause()) this.scene.reset();
  }

  protected result(timing: RoundTiming): StatueResult {
    return this.machine.result(timing);
  }
}
