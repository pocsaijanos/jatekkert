export const easeOut = (t: number): number => 1 - (1 - t) ** 3;

interface Tween {
  readonly start: number;
  readonly ms: number;
  readonly step: (t: number) => void;
  readonly done?: () => void;
}

/** Időzített animációk, játékidőben (dt): szünetben állnak, utána onnan folytatódnak. */
export class Tweener {
  private tweens: Tween[] = [];
  private time = 0;

  get now(): number {
    return this.time;
  }

  update(dtMs: number): void {
    this.time += dtMs;
    // Előbb leválasztjuk a listát: egy lépés vagy befejezés közben új animáció is indulhat.
    const running = this.tweens;
    this.tweens = [];
    const alive = running.filter((tw) => {
      const t = Math.min((this.time - tw.start) / tw.ms, 1);
      tw.step(t);
      if (t < 1) return true;
      tw.done?.();
      return false;
    });
    this.tweens = [...alive, ...this.tweens];
  }

  /** `step` 0..1 között kapja a haladást, a legvégén pontosan 1-et. */
  run(ms: number, step: (t: number) => void, done?: () => void): void {
    this.tweens.push({ start: this.time, ms: Math.max(ms, 1), step, done });
  }

  after(ms: number, fn: () => void): void {
    this.run(ms, () => undefined, fn);
  }

  clear(): void {
    this.tweens = [];
  }
}
