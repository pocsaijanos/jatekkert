import type { Clock } from '../../core/clock';
import { PATH_STEP_PX, Point, nearestInWindow } from './path.geometry';
import { PathShape, PathTrace } from './path.types';

/**
 * Ennyit léphet a katica egy mozdulat-eseménynél a középvonalon (px). Előre tágabb, mert a kanyart
 * levágó ujj a következő szakaszon ívhosszban messzebb bukkan fel; hátra szűkebb.
 */
const WINDOW_FORWARD_PX = 160;
const WINDOW_BACK_PX = 90;
/** Az út szélén túl ennyi türelem jár (a fél szélesség szorzója): eddig követ, ezen túl vár. */
export const OFF_PATH_FACTOR = 1.5;
/** Ennél messzebb (a fél szélesség szorzója) azonnal megáll: az ujj nyilvánvalóan elment. */
export const FAR_OFF_FACTOR = 3;
/** Rövid kitérő (pl. kanyarlevágás) türelmi ideje: eddig a katica csak vár, nem áll meg. */
export const OFF_GRACE_MS = 300;
/** A ház ennyire közel (px) már hazaérésnek számít: a gyereknek nem kell a pont végéig húznia. */
const ARRIVE_PX = 36;
/** Visszafordulásnak ennyi hátralépés számít (pontban): a remegés nem fordulás. */
const REVERSAL_MIN_STEPS = 4;

export interface TracerListener {
  /** Az ujj lecsúszott az útról: a katica megáll, onnan lehet folytatni. */
  stopped?(): void;
  /** A katica hazaért. */
  arrived?(trace: PathTrace): void;
}

/**
 * Egy útvonal végigvezetése. A katicát meg kell fogni (a közelében kell leérinteni), utána az ujjat
 * követi a középvonalon. Ha az ujj lecsúszik az útról, a katica megáll ott, ahol volt, és újra meg
 * kell fogni. Nincs hibajelzés és nincs visszaesés: a megtett út megmarad.
 */
export class PathTracer {
  private idx = 0;
  private pointerId: number | null = null;
  private startedAt: number | null = null;
  private finished = false;
  private stopCount = 0;
  private reversalCount = 0;
  private deviations: number[] = [];
  private dir: 1 | -1 | 0 = 0;
  private extreme = 0;
  private readonly forward: number;
  private readonly back: number;
  private readonly arriveSteps: number;
  private offSince: number | null = null;
  private lastIndex: number;

  constructor(
    private readonly shape: PathShape,
    private points: readonly Point[],
    private readonly clock: Clock,
    private readonly halfWidth: number,
    private readonly grabRadius: number,
    private readonly listener: TracerListener = {},
    step = PATH_STEP_PX,
  ) {
    if (points.length < 2) throw new Error('PathTracer: legalább két pont kell');
    this.forward = Math.ceil(WINDOW_FORWARD_PX / step);
    this.back = Math.ceil(WINDOW_BACK_PX / step);
    this.arriveSteps = Math.ceil(ARRIVE_PX / step);
    this.lastIndex = points.length - 1;
  }

  get position(): Point {
    return this.points[this.idx]!;
  }

  /** 0..1, a megtett út aránya. */
  get progress(): number {
    return this.idx / this.lastIndex;
  }

  get index(): number {
    return this.idx;
  }

  get dragging(): boolean {
    return this.pointerId !== null;
  }

  get done(): boolean {
    return this.finished;
  }

  /** Haladási irány (a katica forgatásához): az aktuális pont érintője. */
  get heading(): number {
    const a = this.points[Math.max(0, this.idx - 1)]!;
    const b = this.points[Math.min(this.lastIndex, this.idx + 1)]!;
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  /** Igaz, ha megfogta a katicát. */
  down(pointerId: number, p: Point): boolean {
    if (this.finished || this.pointerId !== null) return false;
    const pos = this.position;
    if (Math.hypot(p.x - pos.x, p.y - pos.y) > this.grabRadius) return false;
    this.pointerId = pointerId;
    this.offSince = null;
    this.startedAt ??= this.clock.now();
    return true;
  }

  move(pointerId: number, p: Point): void {
    if (pointerId !== this.pointerId || this.finished) return;
    const { index, dist } = nearestInWindow(
      this.points,
      p,
      this.idx - this.back,
      this.idx + this.forward,
    );
    if (dist > this.halfWidth * OFF_PATH_FACTOR) {
      // Rövid kitérőnél a katica vár; tartós vagy nagyon messzi lecsúszásnál megáll.
      const now = this.clock.now();
      this.offSince ??= now;
      if (dist > this.halfWidth * FAR_OFF_FACTOR || now - this.offSince >= OFF_GRACE_MS) {
        this.pointerId = null;
        this.offSince = null;
        this.stopCount++;
        this.listener.stopped?.();
      }
      return;
    }
    this.offSince = null;
    this.deviations.push(Math.min(dist / this.halfWidth, OFF_PATH_FACTOR));
    this.trackDirection(index);
    this.idx = index;
    if (this.idx >= this.lastIndex - this.arriveSteps) {
      this.idx = this.lastIndex;
      this.finished = true;
      this.pointerId = null;
      this.listener.arrived?.(this.trace());
    }
  }

  /**
   * Átméretezés (pl. elforgatás) után új középvonal: a katica az arányosan megfelelő helyre kerül,
   * a mérések megmaradnak, a katicát újra meg kell fogni.
   */
  reshape(points: readonly Point[]): void {
    if (points.length < 2) return;
    const progress = this.progress;
    this.points = points;
    this.lastIndex = points.length - 1;
    this.idx = this.finished ? this.lastIndex : Math.round(progress * this.lastIndex);
    this.pointerId = null;
  }

  /** Felemelt ujj: a katica megáll (ez nem számít lecsúszásnak). */
  up(pointerId: number): void {
    if (pointerId === this.pointerId) {
      this.pointerId = null;
      this.offSince = null;
    }
  }

  /** Szünet vagy rendszergesztus: elengedi a katicát. */
  release(): void {
    this.pointerId = null;
  }

  trace(): PathTrace {
    const n = this.deviations.length;
    return {
      shape: this.shape,
      durationMs: this.startedAt === null ? 0 : Math.round(this.clock.now() - this.startedAt),
      stops: this.stopCount,
      meanDeviation: n ? round2(this.deviations.reduce((a, b) => a + b, 0) / n) : 0,
      reversals: this.reversalCount,
    };
  }

  private trackDirection(next: number): void {
    if (next === this.idx) return;
    const d: 1 | -1 = next > this.idx ? 1 : -1;
    if (this.dir === 0) {
      this.dir = d;
      this.extreme = next;
      return;
    }
    if (d === this.dir) {
      this.extreme = d === 1 ? Math.max(this.extreme, next) : Math.min(this.extreme, next);
      return;
    }
    // Irányváltás csak akkor számít, ha a csúcsponttól elég messzire ment vissza.
    if (Math.abs(next - this.extreme) >= REVERSAL_MIN_STEPS) {
      if (this.dir === 1) this.reversalCount++;
      this.dir = d;
      this.extreme = next;
    }
  }
}

const round2 = (x: number) => Math.round(x * 100) / 100;
