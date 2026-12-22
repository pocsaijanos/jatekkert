import { EventBus } from '../../core/event-bus';
import { RoundTiming } from '../model';
import { PathMetrics, PathResult, PathRoute, PathTrace } from './path.types';

export type PathPhase = 'intro' | 'tracing' | 'arrived' | 'outro' | 'done';

export const PATH_INTRO_MS = 4000;
export const PATH_ARRIVE_MS = 1600;
/** A záró jelenet (előjön a katica családja) ideje. */
export const PATH_OUTRO_MS = 5000;
/** Ennyi tétlenség után a kéz újra megmutatja, mit kell csinálni (utasítás szöveg helyett). */
export const PATH_HINT_AFTER_MS = 6000;

export type PathRoundEvents = {
  phase: { phase: PathPhase };
  /** Új útvonal indul. */
  path: { index: number; route: PathRoute };
  hint: Record<string, never>;
};

export interface PathRoundOptions {
  readonly showIntro: boolean;
  readonly introMs?: number;
  readonly arriveMs?: number;
  readonly outroMs?: number;
}

/**
 * Egy Útvonal-kör: 5 útvonal egymás után. A geometria (pixelek) a jelenet dolga, mert a képernyő
 * méretétől függ; ez az osztály csak a sorrendet, az időzítést és a mérések gyűjtését végzi.
 */
export class PathRound {
  readonly events = new EventBus<PathRoundEvents>();
  private phaseName: PathPhase = 'intro';
  private phaseLeft = 0;
  private idle = 0;
  private pathIndex = -1;
  private readonly traces: PathTrace[] = [];

  constructor(
    private readonly level: number,
    private readonly routes: readonly PathRoute[],
    private readonly opts: PathRoundOptions,
  ) {}

  get phase(): PathPhase {
    return this.phaseName;
  }

  get index(): number {
    return this.pathIndex;
  }

  /** Az aktuális útvonal; a bemutató alatt már az első. */
  get route(): PathRoute {
    return this.routes[Math.max(0, this.pathIndex)]!;
  }

  get total(): number {
    return this.routes.length;
  }

  start(): void {
    if (this.opts.showIntro) this.enter('intro', this.opts.introMs ?? PATH_INTRO_MS);
    else this.nextPath();
  }

  tick(dtMs: number): void {
    if (this.phaseName === 'tracing') {
      this.idle += dtMs;
      if (this.idle >= PATH_HINT_AFTER_MS) {
        this.idle = 0;
        this.events.emit('hint', {});
      }
      return;
    }
    if (this.phaseName === 'done') return;
    this.phaseLeft -= dtMs;
    if (this.phaseLeft > 0) return;
    if (this.phaseName === 'intro' || this.phaseName === 'arrived') this.nextPath();
    else if (this.phaseName === 'outro') this.enter('done', 0);
  }

  /** A gyerek csinál valamit (megfogta vagy húzza a katicát): nem kell súgni. */
  activity(): void {
    this.idle = 0;
  }

  /** A katica hazaért az aktuális útvonalon. */
  arrived(trace: PathTrace): void {
    if (this.phaseName !== 'tracing') return;
    this.traces.push(trace);
    if (this.traces.length >= this.total) this.enter('outro', this.opts.outroMs ?? PATH_OUTRO_MS);
    else this.enter('arrived', this.opts.arriveMs ?? PATH_ARRIVE_MS);
  }

  result(timing: RoundTiming): PathResult {
    return {
      gameId: 'path',
      ...timing,
      level: this.level,
      completed: this.phaseName === 'done' || this.phaseName === 'outro',
      levelUp: false,
      traces: [...this.traces],
      ...pathMetrics(this.traces),
    };
  }

  private nextPath(): void {
    this.pathIndex++;
    this.idle = 0;
    this.enter('tracing', 0);
    this.events.emit('path', { index: this.pathIndex, route: this.route });
  }

  private enter(phase: PathPhase, ms: number): void {
    this.phaseName = phase;
    this.phaseLeft = ms;
    this.events.emit('phase', { phase });
  }
}

/** Kör-szintű mérőszámok: átlagos eltérés útvonalanként egyenlő súllyal, megállások és fordulások összege. */
export function pathMetrics(traces: readonly PathTrace[]): PathMetrics {
  if (!traces.length) return { meanDeviation: 0, stops: 0, reversals: 0 };
  const mean = traces.reduce((a, t) => a + t.meanDeviation, 0) / traces.length;
  return {
    meanDeviation: Math.round(mean * 100) / 100,
    stops: traces.reduce((a, t) => a + t.stops, 0),
    reversals: traces.reduce((a, t) => a + t.reversals, 0),
  };
}
