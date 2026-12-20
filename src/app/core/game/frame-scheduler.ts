import { Unsubscribe } from '../event-bus';
import { FrameCallback } from './game.types';

/** Egy képkocka legfeljebb ennyi ideig tarthat a játéklogika szemében (100 ms ≈ 10 fps). */
export const MAX_FRAME_MS = 100;

/**
 * A Pixi tickertől független képkocka-elosztó. Tiszta, tesztelhető: a host hívja a `tick(now)`-ot.
 * Szünetben nem hív, és a `dtMs`-t levágja, így háttérből visszatérve nincs „időugrás”.
 */
export class FrameScheduler {
  private readonly callbacks = new Set<FrameCallback>();
  private last: number | null = null;
  private paused = false;

  add(cb: FrameCallback): Unsubscribe {
    this.callbacks.add(cb);
    return () => this.callbacks.delete(cb);
  }

  tick(now: number): void {
    if (this.paused) return;
    const dt = this.last === null ? 0 : Math.min(Math.max(now - this.last, 0), MAX_FRAME_MS);
    this.last = now;
    for (const cb of [...this.callbacks]) cb(now, dt);
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    this.last = null; // az első képkocka szünet után dt = 0
  }

  get isPaused(): boolean {
    return this.paused;
  }

  clear(): void {
    this.callbacks.clear();
  }
}
