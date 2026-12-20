import { Container, Graphics } from 'pixi.js';
import { Unsubscribe } from '../../core/event-bus';
import { GameContext, GameModule, MODULE_FINISHED } from '../../core/game/game.types';
import { PeekFeedCoop } from '../../domain/peek/peek-feed.coop';
import { CoopAnimal, CoopAnimalKind, PeekResponderResult } from '../../domain/peek/peek.types';
import { statueMetrics } from '../../domain/statue/statue.metrics';
import { STATUE_LEVELS, StatueTrial } from '../../domain/statue/statue.types';
import { FeedbackKind, TrialRunner, TrialSpec } from '../../domain/statue/trial-runner';
import { AnimalFigure, createAnimal, createCarrot, createSparkle, createZzz } from '../shared/art';

/** Közös játékban kicsit hosszabb a látható ablak: a figyelem megoszlik a testvérrel. */
const COOP_EXTRA_VISIBLE_MS = 500;
const LEAVE_MS = 900;

export interface ResponderStart {
  /** A báty Szobor-szintje. */
  readonly level: number;
}

/**
 * Kukucs-Etetés, báty (jobb oldal): a Szobor szabálya szerint dönt. Az éhes állatot megeteti,
 * az álmosat békén hagyja. A próba-logika a Szobor TrialRunner-e, a reakcióidő az érkezéstől számít.
 * Ez a modul hajtja a közös sávot (coop.tick), hogy képkockánként pontosan egyszer lépjen.
 */
export class PeekResponderGame implements GameModule<ResponderStart, PeekResponderResult> {
  readonly id = 'peek-feed' as const;
  readonly skills = ['inhibition'] as const;

  private ctx: GameContext | null = null;
  private runner: TrialRunner | null = null;
  private level = 1;
  private subs: Unsubscribe[] = [];
  private trials: StatueTrial[] = [];
  private readonly root = new Container();
  private readonly bg = new Graphics();
  private readonly fx = new Container();
  private readonly zzz = createZzz();
  private readonly figures = new Map<CoopAnimalKind, AnimalFigure>();
  private active: { animal: CoopAnimal; fig: AnimalFigure } | null = null;
  private leaving: { fig: AnimalFigure; from: number; start: number; fed: boolean } | null = null;
  private interrupted: TrialSpec | null = null;
  private tweens: { start: number; ms: number; fn: (t: number) => void; done?: () => void }[] = [];
  private now = 0;
  private startedAt = 0;
  private startedIso = '';
  private size = '';
  private groundY = 0;

  constructor(private readonly coop: PeekFeedCoop) {}

  start(ctx: GameContext, start: ResponderStart): void {
    this.ctx = ctx;
    this.level = start.level;
    this.startedAt = ctx.clock.now();
    this.startedIso = new Date().toISOString();
    const level = STATUE_LEVELS[Math.min(Math.max(start.level, 1), STATUE_LEVELS.length) - 1]!;
    for (const kind of ['bunny', 'bear', 'hedgehog'] as const) {
      const f = createAnimal(kind);
      f.root.visible = false;
      this.figures.set(kind, f);
    }
    this.root.addChild(
      this.bg,
      ...[...this.figures.values()].map((f) => f.root),
      this.zzz,
      this.fx,
    );
    this.zzz.visible = false;
    ctx.stage.addChild(this.root);

    this.runner = new TrialRunner(ctx.clock, level.visibleMs + COOP_EXTRA_VISIBLE_MS, {
      feedback: (kind) => this.onFeedback(kind),
      done: (trial) => {
        this.trials.push(trial);
        this.leave(trial.response === 'tap' && this.active?.animal.stimulus === 'go');
        this.coop.resolve(trial);
      },
    });

    this.subs.push(
      this.coop.events.on('revealed', (a) => this.onRevealed(a)),
      this.coop.events.on('arrived', (a) =>
        this.runner!.begin({ index: a.id, stimulus: a.stimulus, ruleSet: 'A' }),
      ),
      this.coop.events.on('done', () =>
        ctx.events.emit(MODULE_FINISHED, { playerId: ctx.player.id }),
      ),
      ctx.input.on('down', (e) => {
        const a = this.active;
        if (!a) return;
        const { hit, root } = a.fig;
        if (Math.hypot(e.x - (root.x + hit.x), e.y - (root.y + hit.y)) < hit.r)
          this.runner!.tap(e.t);
      }),
      ctx.onFrame((now, dt) => {
        this.now = now;
        this.coop.tick(dt);
        this.runner!.tick(dt);
        this.frame(now);
      }),
    );
  }

  pause(): void {
    const r = this.runner;
    if (r && r.step !== 'idle' && !r.responded && r.current) {
      this.interrupted = r.current;
      r.abort();
    }
  }

  resume(): void {
    if (this.interrupted) {
      this.runner?.begin(this.interrupted);
      this.interrupted = null;
    }
  }

  stop(): PeekResponderResult {
    this.subs.forEach((off) => off());
    this.subs = [];
    const ctx = this.ctx!;
    return {
      gameId: 'peek-feed',
      playerId: ctx.player.id,
      startedAt: this.startedIso,
      durationMs: Math.round(ctx.clock.now() - this.startedAt),
      level: this.level,
      completed: this.coop.isDone,
      levelUp: false,
      trials: this.trials,
      ...statueMetrics(this.trials),
    };
  }

  private onRevealed(animal: CoopAnimal): void {
    const fig = this.figures.get(animal.kind)!;
    fig.setAwake(animal.stimulus === 'go');
    fig.body.scale.set(1);
    fig.body.rotation = 0;
    fig.root.alpha = 1;
    fig.root.visible = true;
    this.active = { animal, fig };
  }

  private onFeedback(kind: FeedbackKind): void {
    const a = this.active;
    if (!a) return;
    const fig = a.fig;
    const sound = this.ctx!.sound;
    if (kind === 'feed') {
      sound.play('feed');
      const carrot = createCarrot();
      carrot.position.set(fig.root.x + 10, fig.root.y - 80);
      this.fx.addChild(carrot);
      this.tween(
        500,
        (t) => {
          carrot.scale.set(1 - t * 0.6);
          fig.body.y = -Math.sin(t * Math.PI) * 30;
        },
        () => carrot.destroy(),
      );
      for (let i = 0; i < 6; i++) {
        const s = createSparkle();
        const ang = (i / 6) * Math.PI * 2;
        this.fx.addChild(s);
        this.tween(
          600,
          (t) => {
            s.position.set(
              fig.root.x + Math.cos(ang) * 80 * t,
              fig.root.y - 150 + Math.sin(ang) * 80 * t,
            );
            s.alpha = 1 - t;
          },
          () => s.destroy(),
        );
      }
    } else if (kind === 'stretch') {
      sound.play('stretch');
      this.tween(650, (t) => (fig.body.scale.y = 1 + 0.16 * Math.sin(t * Math.PI)));
    } else if (kind === 'calm') {
      sound.play('sleepHum');
      fig.setAwake(false);
    }
  }

  /** A megetetett állat jóllakottan továbbsétál (a közös kertbe), az álmos lefekszik és eltűnik. */
  private leave(fed: boolean): void {
    const a = this.active;
    if (!a) return;
    this.leaving = { fig: a.fig, from: a.fig.root.x, start: this.now, fed };
    this.active = null;
  }

  private frame(now: number): void {
    const b = this.ctx!.bounds;
    const key = `${b.x},${b.y},${b.width},${b.height}`;
    if (key !== this.size) {
      this.size = key;
      this.groundY = b.y + b.height * 0.8;
      this.bg.clear().rect(b.x, b.y, b.width, b.height).fill(0xe3eef7);
      this.bg.rect(b.x, this.groundY, b.width, b.y + b.height - this.groundY).fill(0xc7dba9);
      this.bg.rect(b.x, this.groundY + 20, b.width * 0.5, 26).fill(0xe3d3b5);
    }

    this.tweens = this.tweens.filter((tw) => {
      const t = (now - tw.start) / tw.ms;
      tw.fn(Math.min(t, 1));
      if (t < 1) return true;
      tw.done?.();
      return false;
    });

    const centerX = b.x + b.width * 0.5;
    const a = this.active;
    if (a) {
      // A sáv második fele: a bal szélről besétál a közepére.
      const p = this.coop.current?.id === a.animal.id ? this.coop.laneProgress : 1;
      const walk = Math.max(0, Math.min((p - 0.5) / 0.5, 1));
      const x = b.x - 90 + (centerX - (b.x - 90)) * walk;
      a.fig.root.position.set(x, this.groundY + 10);
      if (walk < 1) a.fig.body.y = -Math.abs(Math.sin(now / 120)) * 10;
      this.zzz.visible = a.animal.stimulus === 'nogo' && walk > 0;
      this.zzz.position.set(x + 40, this.groundY - 200);
      a.fig.root.visible = walk > 0;
    } else {
      this.zzz.visible = false;
    }

    const l = this.leaving;
    if (l) {
      const t = Math.min((now - l.start) / LEAVE_MS, 1);
      if (l.fed) l.fig.root.x = l.from + t * (b.x + b.width + 100 - l.from);
      else l.fig.root.alpha = 1 - t;
      l.fig.body.y = l.fed ? -Math.abs(Math.sin(now / 110)) * 12 : 0;
      if (t >= 1) {
        l.fig.root.visible = false;
        this.leaving = null;
      }
    }
  }

  private tween(ms: number, fn: (t: number) => void, done?: () => void): void {
    this.tweens.push({ start: this.now, ms, fn, done });
  }
}
