import type { Rng } from '../../core/rng';
import { RoundTiming } from '../../domain/model';
import { PathTracer } from '../../domain/path/path-tracer';
import { Point } from '../../domain/path/path.geometry';
import { PathRound } from '../../domain/path/path.round';
import { pickRoutes } from '../../domain/path/path.routes';
import { routePoints } from '../../domain/path/path.shapes';
import { PATH_LEVELS, PathLevel, PathResult, PathRoute } from '../../domain/path/path.types';
import { BaseGame } from '../shared/base-game';
import { pathBox } from './path.layout';
import { PathScene } from './path.scene';

/** A katica megfogási sugara: a katica maga kb. 86 px, ennél bőkezűbb. */
const GRAB_RADIUS = 70;
/** Ennyi mozdulatlanság után a katica már nem totyog. */
const STILL_AFTER_MS = 120;

/**
 * Útvonal: ujjal haza kell vezetni a katicát. A szabályok a PathTracer/PathRound-ban, a rajz a
 * PathScene-ben; ez a modul köti össze őket.
 */
export class PathGame extends BaseGame<PathResult> {
  readonly id = 'path';
  private readonly level: PathLevel;
  private readonly round: PathRound;
  private scene!: PathScene;
  private tracer: PathTracer | null = null;
  private lastMoveAt = 0;

  constructor(opts: { readonly level: number; readonly showIntro: boolean }, rng: Rng) {
    super();
    this.level = PATH_LEVELS[opts.level - 1]!;
    this.round = new PathRound(opts.level, pickRoutes(this.level, rng), {
      showIntro: opts.showIntro,
    });
  }

  protected onStart(): void {
    const { ctx, round } = this;
    const scene = (this.scene = new PathScene(
      () => ctx.bounds,
      () => this.reshape(),
    ));
    ctx.stage.addChild(scene.root);
    scene.relayout();

    this.listen(
      round.events.on('path', ({ index, route }) => {
        this.newTracer(route);
        scene.setProgress(index, round.total);
        if (index === 0) scene.hint();
      }),
      round.events.on('phase', ({ phase }) => {
        if (phase === 'intro') {
          // A bemutatón az első útvonal már látszik, a kéz megmutatja a húzást.
          this.newTracer(round.route);
          scene.setProgress(0, round.total);
          scene.hint(3800);
        } else if (phase === 'arrived') {
          scene.setProgress(round.index + 1, round.total);
        } else if (phase === 'outro') {
          scene.setProgress(round.total, round.total);
          scene.outro();
          ctx.sound.play('reward');
        } else if (phase === 'done') ctx.finish();
      }),
      round.events.on('hint', () => scene.hint()),
      ctx.input.on('down', (e) => {
        if (round.phase !== 'tracing' || !this.tracer?.down(e.pointerId, e)) return;
        scene.stopHint();
        round.activity();
        ctx.sound.play('tap');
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
        round.tick(dt);
        scene.update(dt);
        const t = this.tracer;
        if (t)
          scene.moveBug({
            pos: t.position,
            heading: t.heading,
            progress: t.progress,
            moving: t.dragging && now - this.lastMoveAt < STILL_AFTER_MS,
          });
      }),
    );
    round.start();
  }

  override pause(): void {
    this.tracer?.release();
  }

  protected result(timing: RoundTiming): PathResult {
    return this.round.result(timing);
  }

  private newTracer(route: PathRoute): void {
    const points = this.points(route);
    this.tracer = new PathTracer(
      route.shape,
      points,
      this.ctx.clock,
      this.level.widthPt / 2,
      GRAB_RADIUS,
      {
        stopped: () => this.scene.stopped(),
        arrived: (trace) => {
          this.ctx.sound.play('arrive');
          this.scene.arrived();
          this.round.arrived(trace);
        },
      },
    );
    this.scene.setPath(points, this.level.widthPt);
  }

  /** Átméretezés: az útvonal újraszámolódik, a katica arányosan a helyén marad. */
  private reshape(): void {
    if (!this.tracer || (this.round.phase !== 'intro' && this.round.phase !== 'tracing')) return;
    const points = this.points(this.round.route);
    this.tracer.reshape(points);
    this.scene.setPath(points, this.level.widthPt);
  }

  private points(route: PathRoute): readonly Point[] {
    return routePoints(route, pathBox(this.ctx.bounds, this.level.widthPt));
  }
}
