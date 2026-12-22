import { Unsubscribe } from '../../core/event-bus';
import { InputZone } from '../../core/input/input-surface';
import { Gesture } from '../../domain/peek/peek.types';

const SWIPE_PX = 70;

export interface RevealTarget {
  hits(x: number, y: number): boolean;
  /** Megvolt a kért mozdulat. */
  fire(): void;
  /** Söprés helyett csak megérintette: erre is kell látható válasz, ok–okozat nélkül nem marad. */
  touched(): void;
}

/** A 2 éves mozdulata a közös játékokban: koppintás vagy söprés egy nagy célterületen. */
export class RevealInput {
  private readonly swipes = new Map<number, number>();

  constructor(
    private readonly gesture: Gesture,
    private readonly target: RevealTarget,
  ) {}

  listen(input: InputZone): Unsubscribe[] {
    return [
      input.on('down', (e) => {
        if (!this.target.hits(e.x, e.y)) return;
        if (this.gesture === 'tap') this.target.fire();
        else this.swipes.set(e.pointerId, e.x);
      }),
      input.on('move', (e) => {
        const x0 = this.swipes.get(e.pointerId);
        if (x0 === undefined || Math.abs(e.x - x0) <= SWIPE_PX) return;
        this.swipes.delete(e.pointerId);
        this.target.fire();
      }),
      input.on('up', (e) => this.swipes.delete(e.pointerId) && this.target.touched()),
      input.on('cancel', (e) => this.swipes.delete(e.pointerId)),
    ];
  }

  clear(): void {
    this.swipes.clear();
  }
}
