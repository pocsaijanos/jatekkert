import { EventBus } from '../../core/event-bus';

/** Ennyi idő alatt ér át egy elem a bal oldalról a jobbra (a sáv két fele). */
export const LANE_MS = 2400;
/** Ha a bal oldal ennyi ideig nem indít elemet, jön a segítés. */
export const HINT_AFTER_MS = 5000;
/** A közös záró jelenet (az állatok együtt táncolnak a két oldalon) ideje. */
export const COOP_OUTRO_MS = 5000;

export type LaneEvents<TItem> = {
  revealed: TItem;
  arrived: TItem;
  resolved: TItem;
  hint: Record<string, never>;
  /** Minden elem sorra került: záró jelenet, utána `done`. */
  outro: Record<string, never>;
  done: Record<string, never>;
};

/**
 * A közös játékok csővezetéke: a bal oldal (2 éves) elindít egy elemet, az átér a jobb oldalra, ott
 * a testvér (4 éves) dönt róla. Egyszerre egy elem van úton. Tiszta logika (dt-vezérelt), a két
 * játékmodul ezen az objektumon át beszél. A leszármazott azt adja meg, mi a döntés.
 */
export abstract class LaneCoop<TItem> {
  readonly events = new EventBus<LaneEvents<TItem>>();

  private revealedCount = 0;
  private resolvedCount = 0;
  private inFlight: TItem | null = null;
  private laneLeft = 0;
  private arrived = false;
  private idleMs = 0;
  private hinted = false;
  private hintCount = 0;
  private holdLeft = 0;
  private outroLeft: number | null = null;

  protected constructor(private readonly items: readonly TItem[]) {}

  get reveals(): number {
    return this.revealedCount;
  }

  get hints(): number {
    return this.hintCount;
  }

  get canReveal(): boolean {
    return !this.inFlight && this.holdLeft <= 0 && this.revealedCount < this.items.length;
  }

  /** A sáv haladása 0..1: 0–0,5 a bal, 0,5–1 a jobb oldalon. */
  get laneProgress(): number {
    return this.inFlight ? 1 - Math.max(this.laneLeft, 0) / LANE_MS : 0;
  }

  get isDone(): boolean {
    return this.resolvedCount >= this.items.length;
  }

  reveal(): TItem | null {
    if (!this.canReveal) return null;
    const item = this.items[this.revealedCount++]!;
    this.inFlight = item;
    this.laneLeft = LANE_MS;
    this.arrived = false;
    this.resetIdle();
    this.events.emit('revealed', item);
    return item;
  }

  tick(dtMs: number): void {
    if (this.outroLeft !== null) {
      this.outroLeft -= dtMs;
      if (this.outroLeft > 0) return;
      this.outroLeft = null;
      this.events.emit('done', {});
      return;
    }
    if (this.holdLeft > 0) {
      this.holdLeft -= dtMs;
      return;
    }
    if (this.inFlight && !this.arrived) {
      this.laneLeft -= dtMs;
      if (this.laneLeft <= 0) {
        this.arrived = true;
        this.events.emit('arrived', this.inFlight);
      }
    } else if (this.canReveal) {
      this.idleMs += dtMs;
      if (!this.hinted && this.idleMs >= HINT_AFTER_MS) {
        this.hinted = true;
        this.hintCount++;
        this.events.emit('hint', {});
      }
    }
  }

  /** Az az elem, amiről a jobb oldal most dönthet (már megérkezett). */
  protected get awaiting(): TItem | null {
    return this.arrived ? this.inFlight : null;
  }

  protected get resolvedTotal(): number {
    return this.resolvedCount;
  }

  /** A döntés megszületett: jöhet a következő elem, vagy a záró jelenet. */
  protected completeCurrent(): void {
    const item = this.awaiting;
    if (!item) return;
    this.inFlight = null;
    this.arrived = false;
    this.resolvedCount++;
    this.resetIdle();
    this.events.emit('resolved', item);
    if (this.isDone) {
      this.outroLeft = COOP_OUTRO_MS;
      this.events.emit('outro', {});
    }
  }

  /** Rövid közjáték (pl. szabálycsere): addig nem indul új elem, és a segítés órája sem jár. */
  protected hold(ms: number): void {
    this.holdLeft = ms;
  }

  private resetIdle(): void {
    this.idleMs = 0;
    this.hinted = false;
  }
}
