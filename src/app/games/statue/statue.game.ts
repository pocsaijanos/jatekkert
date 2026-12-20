import { Unsubscribe } from '../../core/event-bus';
import { GameContext, GameModule, MODULE_FINISHED } from '../../core/game/game.types';
import { StatueMachine } from '../../domain/statue/statue.machine';
import { STATUE_LEVELS, StatueResult } from '../../domain/statue/statue.types';
import { SoundName } from '../../core/sound/sound.service';
import { FeedbackKind } from '../../domain/statue/trial-runner';
import { StatueScene } from './statue.scene';

export interface StatueStart {
  readonly level: number;
  readonly showIntro: boolean;
}

const FEEDBACK_SOUND: Partial<Record<FeedbackKind, SoundName>> = {
  feed: 'feed',
  stretch: 'stretch',
  calm: 'sleepHum',
};

/** Szobor (Go/No-Go): a nyuszi éhes, a maci alszik. A szabályok a StatueMachine-ben, a rajz a StatueScene-ben. */
export class StatueGame implements GameModule<StatueStart, StatueResult> {
  readonly id = 'statue' as const;
  readonly skills = ['inhibition', 'flexibility'] as const;

  private machine: StatueMachine | null = null;
  private scene: StatueScene | null = null;
  private ctx: GameContext | null = null;
  private subs: Unsubscribe[] = [];

  start(ctx: GameContext, start: StatueStart): void {
    this.ctx = ctx;
    const level = STATUE_LEVELS[Math.min(Math.max(start.level, 1), STATUE_LEVELS.length) - 1]!;
    const machine = (this.machine = new StatueMachine(level, ctx.rng, ctx.clock, {
      showIntro: start.showIntro,
    }));
    const scene = (this.scene = new StatueScene(machine.bushes, () => ctx.bounds));
    ctx.stage.addChild(scene.root);

    this.subs.push(
      machine.events.on('trial', (v) => scene.trial(v)),
      machine.events.on('step', (e) => scene.step(e.step)),
      machine.events.on('feedback', (f) => {
        scene.feedback(f.kind);
        const s = FEEDBACK_SOUND[f.kind];
        if (s) ctx.sound.play(s);
      }),
      machine.events.on('phase', ({ phase }) => {
        scene.phase(phase);
        if (phase === 'ruleSwitch') ctx.sound.play('ruleSwitch');
        if (phase === 'attention') ctx.sound.play('peek');
        if (phase === 'outro') ctx.sound.play('reward');
        if (phase === 'done') ctx.events.emit(MODULE_FINISHED, { playerId: ctx.player.id });
      }),
      ctx.input.on('down', (e) =>
        scene.hitTarget(e.x, e.y) ? machine.tapTarget(e.t) : machine.tapEmpty(e.t),
      ),
      ctx.onFrame((now, dt) => {
        machine.tick(dt);
        scene.update(now);
      }),
    );
    machine.start();
  }

  pause(): void {
    this.machine?.pause();
    this.scene?.reset();
  }

  resume(): void {
    /* a gép a következő képkockától folytatja; a megszakított próba újra jön */
  }

  stop(): StatueResult {
    this.subs.forEach((off) => off());
    this.subs = [];
    return this.machine!.result(this.ctx!.player.id);
  }
}
