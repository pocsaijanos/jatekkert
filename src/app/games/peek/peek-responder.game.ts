import { RoundTiming } from '../../domain/model';
import { PeekFeedCoop } from '../../domain/peek/peek-feed.coop';
import { PeekResponderResult } from '../../domain/peek/peek.types';
import { statueMetrics } from '../../domain/statue/statue.metrics';
import { STATUE_LEVELS, StatueTrial } from '../../domain/statue/statue.types';
import { TrialRunner, TrialSpec } from '../../domain/statue/trial-runner';
import { BaseGame } from '../shared/base-game';
import { FEEDBACK_SOUND } from '../statue/statue.game';
import { PeekResponderScene } from './peek-responder.scene';

/** Közös játékban kicsit hosszabb a látható ablak: a figyelem megoszlik a testvérrel. */
const COOP_EXTRA_VISIBLE_MS = 500;

/**
 * Kukucs-Etetés, jobb oldal (4 éves): a Szobor szabálya szerint dönt. Az éhes állatot megeteti, az
 * álmosat békén hagyja. A reakcióidő az érkezéstől számít. Ez a modul hajtja a közös sávot
 * (`coop.tick`), hogy képkockánként pontosan egyszer lépjen.
 */
export class PeekResponderGame extends BaseGame<PeekResponderResult> {
  readonly id = 'peek-respond';
  private readonly trials: StatueTrial[] = [];
  private runner!: TrialRunner;
  private interrupted: TrialSpec | null = null;

  constructor(
    private readonly coop: PeekFeedCoop,
    private readonly level: number,
  ) {
    super();
  }

  protected onStart(): void {
    const { ctx, coop } = this;
    const scene = new PeekResponderScene(() => ctx.bounds);
    ctx.stage.addChild(scene.root);
    scene.relayout();

    const visibleMs = STATUE_LEVELS[this.level - 1]!.visibleMs + COOP_EXTRA_VISIBLE_MS;
    const runner = (this.runner = new TrialRunner(ctx.clock, visibleMs, {
      feedback: (kind) => {
        scene.feedback(kind);
        const sound = FEEDBACK_SOUND[kind];
        if (sound) ctx.sound.play(sound);
      },
      done: (trial) => {
        this.trials.push(trial);
        scene.leave(trial.stimulus === 'go' && trial.response === 'tap');
        coop.resolve(trial);
      },
    }));

    this.listen(
      coop.events.on('revealed', (animal) => scene.expect(animal)),
      coop.events.on('arrived', (a) =>
        runner.begin({ index: a.id, stimulus: a.stimulus, ruleSet: 'A' }),
      ),
      coop.events.on('outro', () => {
        scene.outro();
        ctx.sound.play('reward');
      }),
      coop.events.on('done', () => ctx.finish()),
      ctx.input.on('down', (e) => scene.hitTarget(e.x, e.y) && runner.tap(e.t)),
      ctx.onFrame((_now, dt) => {
        coop.tick(dt);
        runner.tick(dt);
        scene.update(dt);
        scene.walk(coop.laneProgress);
      }),
    );
  }

  override pause(): void {
    const r = this.runner;
    if (r.step === 'idle' || r.responded || !r.current) return;
    this.interrupted = r.current;
    r.abort();
  }

  override resume(): void {
    if (this.interrupted) this.runner.begin(this.interrupted);
    this.interrupted = null;
  }

  protected result(timing: RoundTiming): PeekResponderResult {
    return {
      gameId: 'peek-respond',
      ...timing,
      level: this.level,
      completed: this.coop.isDone,
      levelUp: false,
      trials: this.trials,
      ...statueMetrics(this.trials),
    };
  }
}
