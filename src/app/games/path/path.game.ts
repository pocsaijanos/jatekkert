import { Unsubscribe } from '../../core/event-bus';
import { GameContext, GameModule, MODULE_FINISHED } from '../../core/game/game.types';
import { PathTracer } from '../../domain/path/path-tracer';
import { pathPoints } from '../../domain/path/path.geometry';
import { PathRound } from '../../domain/path/path.round';
import { PATH_LEVELS, PathLevel, PathResult, PathShape } from '../../domain/path/path.types';
import { pathBox } from './path.layout';
import { PathScene } from './path.scene';

export interface PathStart {
  readonly level: number;
  readonly showIntro: boolean;
}

/** A katica megfogási sugara: a katica maga kb. 84 px, ennél bőkezűbb. */
const GRAB_RADIUS = 70;

/**
 * Útvonal: ujjal haza kell vezetni a katicát. A szabályok a PathTracer/PathRound-ban, a rajz a
 * PathScene-ben; ez a modul köti össze őket a GameContexttel.
 */
export class PathGame implements GameModule<PathStart, PathResult> {
  readonly id = 'path' as const;
  readonly skills = ['fine-motor'] as const;

  private ctx: GameContext | null = null;
  private round: PathRound | null = null;
  private scene: PathScene | null = null;
  private tracer: PathTracer | null = null;
  private level: PathLevel = PATH_LEVELS[0]!;
  private subs: Unsubscribe[] = [];
  private startedAt = 0;
  private startedIso = '';
  private boundsKey = '';
  private lastMoveAt = 0;

  start(ctx: GameContext, start: PathStart): void {
    this.ctx = ctx;
    this.startedAt = ctx.clock.now();
    this.startedIso = new Date().toISOString();
    this.level = PATH_LEVELS[Math.min(Math.max(start.level, 1), PATH_LEVELS.length) - 1]!;
    const round = (this.round = new PathRound(this.level, { showIntro: start.showIntro }));
    const scene = (this.scene = new PathScene(() => ctx.bounds));
    ctx.stage.addChild(scene.root);

    this.subs.push(
      round.events.on('path', ({ index, shape }) => {
        this.newTracer(shape);
        scene.setProgress(index, round.total);
        if (index === 0) scene.hint();
      }),
      round.events.on('phase', ({ phase }) => {
        if (phase === 'intro') {
          // A bemutatón az első útvonal már látszik, a kéz megmutatja a húzást.
          this.newTracer(this.level.shapes[0]!);
          scene.setProgress(0, round.total);
          scene.hint(3800);
        }
        if (phase === 'outro') {
          scene.setProgress(round.total, round.total);
          scene.outro();
          ctx.sound.play('reward');
        }
        if (phase === 'done') ctx.events.emit(MODULE_FINISHED, { playerId: ctx.player.id });
      }),
      round.events.on('hint', () => scene.hint()),
      ctx.input.on('down', (e) => {
        if (round.phase !== 'tracing' || !this.tracer) return;
        if (this.tracer.down(e.pointerId, e)) {
          scene.stopHint();
          round.activity();
          ctx.sound.play('tap');
        }
      }),
      ctx.input.on('move', (e) => {
        if (!this.tracer?.dragging) return;
        this.tracer.move(e.pointerId, e);
        this.lastMoveAt = ctx.clock.now();
        round.activity();
      }),
      ctx.input.on('up', (e) => this.tracer?.up(e.pointerId)),
      ctx.input.on('cancel', () => this.tracer?.release()),
      ctx.onFrame((now, dt) => {
        this.relayoutIfNeeded();
        round.tick(dt);
        const t = this.tracer;
        if (t)
          scene.update(now, {
            pos: t.position,
            heading: t.heading,
            moving: t.dragging && now - this.lastMoveAt < 120,
          });
      }),
    );
    round.start();
  }

  pause(): void {
    this.tracer?.release();
  }

  resume(): void {
    /* a katica ott vár, ahol volt */
  }

  stop(): PathResult {
    this.subs.forEach((off) => off());
    this.subs = [];
    const ctx = this.ctx!;
    return this.round!.result(
      ctx.player.id,
      this.startedIso,
      Math.round(ctx.clock.now() - this.startedAt),
    );
  }

  private newTracer(shape: PathShape): void {
    const ctx = this.ctx!;
    const points = this.points(shape);
    this.tracer = new PathTracer(shape, points, ctx.clock, this.level.widthPt / 2, GRAB_RADIUS, {
      stopped: () => this.scene?.stopped(),
      arrived: (trace) => {
        ctx.sound.play('arrive');
        this.scene?.arrived();
        this.round?.arrived(trace);
      },
    });
    this.scene!.setPath(points, this.level.widthPt);
  }

  private points(shape: PathShape) {
    const b = this.ctx!.bounds;
    this.boundsKey = `${b.width}x${b.height}`;
    return pathPoints(shape, pathBox(b, this.level.widthPt));
  }

  /** Elforgatás vagy átméretezés után az útvonalat újraszámolja, a katica arányosan a helyén marad. */
  private relayoutIfNeeded(): void {
    const b = this.ctx!.bounds;
    const t = this.tracer;
    const shape = this.round?.shape ?? this.level.shapes[0]!;
    if (!t || `${b.width}x${b.height}` === this.boundsKey) return;
    const points = this.points(shape);
    t.reshape(points);
    this.scene!.setPath(points, this.level.widthPt);
    this.scene!.setProgress(Math.max(0, this.round!.index), this.round!.total);
  }
}
