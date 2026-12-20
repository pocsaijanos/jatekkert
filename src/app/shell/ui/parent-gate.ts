import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  output,
  signal,
} from '@angular/core';
import { SeededRng } from '../../core/rng';
import {
  GATE_HOLD_MS,
  GateQuestion,
  checkGate,
  createGateQuestion,
} from '../../domain/parent/parent-gate';

/**
 * Szülői kapu: a fogaskereket 2 másodpercig nyomva kell tartani (közben gyűrű telik), utána egy
 * összeadás jön. A gyerek véletlen koppintása így nem nyitja meg a szülői felületet.
 */
@Component({
  selector: 'app-parent-gate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="gear"
      aria-label="Szülői felület (tartsd nyomva)"
      [class.holding]="holding()"
      (pointerdown)="hold($event)"
      (pointerup)="release()"
      (pointercancel)="release()"
      (pointerleave)="release()"
      (contextmenu)="$event.preventDefault()"
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" fill="none" stroke="#d9d4c7" stroke-width="3" />
        <circle
          class="ring"
          cx="24"
          cy="24"
          r="21"
          fill="none"
          stroke="#7fa56b"
          stroke-width="3"
          pathLength="1"
          [style.animation-duration.ms]="holdMs"
        />
        <circle cx="24" cy="24" r="9" fill="none" stroke="#8b8678" stroke-width="5" />
        @for (a of teeth; track a) {
          <rect
            x="21.5"
            y="9"
            width="5"
            height="7"
            rx="1.5"
            fill="#8b8678"
            [attr.transform]="'rotate(' + a + ' 24 24)'"
          />
        }
      </svg>
    </button>

    @if (question(); as q) {
      <div class="overlay" role="dialog" aria-modal="true" aria-label="Szülői ellenőrzés">
        <form class="card" (submit)="$event.preventDefault(); submit(q)">
          <p>Szülőknek: mennyi {{ q.a }} + {{ q.b }}?</p>
          <input
            name="answer"
            inputmode="numeric"
            autocomplete="off"
            [value]="answer()"
            (input)="answer.set($any($event.target).value)"
            [class.retry]="retry()"
            autofocus
          />
          <div class="actions">
            <button type="button" (click)="close()">Mégse</button>
            <button type="submit">Tovább</button>
          </div>
        </form>
      </div>
    }
  `,
  styles: `
    .gear {
      width: 64px;
      height: 64px;
      padding: 6px;
      border: 0;
      background: none;
      opacity: 0.7;
      touch-action: none;
      -webkit-touch-callout: none;
      user-select: none;
    }
    .ring {
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
      transform: rotate(-90deg);
      transform-origin: center;
    }
    .holding .ring {
      animation: fill linear forwards;
    }
    @keyframes fill {
      to {
        stroke-dashoffset: 0;
      }
    }
    .overlay {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      background: rgb(61 74 58 / 0.35);
      z-index: 10;
    }
    .card {
      background: #fffdf8;
      border-radius: 20px;
      padding: 24px 28px;
      min-width: 300px;
      font-size: 20px;
      color: #3d4a3a;
    }
    input {
      font-size: 28px;
      width: 100%;
      padding: 8px 12px;
      border: 2px solid #d9d4c7;
      border-radius: 12px;
      box-sizing: border-box;
    }
    /* Nincs piros „hibás” jelzés, csak egy enyhe rezzenés. */
    input.retry {
      animation: nudge 0.3s;
    }
    @keyframes nudge {
      50% {
        transform: translateX(6px);
      }
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      margin-top: 16px;
    }
    .actions button {
      font-size: 18px;
      padding: 10px 18px;
      border-radius: 12px;
      border: 0;
      background: #e8e3d6;
    }
    .actions button[type='submit'] {
      background: #7fa56b;
      color: white;
    }
  `,
})
export class ParentGate {
  readonly opened = output<void>();
  protected readonly holdMs = GATE_HOLD_MS;
  protected readonly teeth = [0, 45, 90, 135, 180, 225, 270, 315];
  protected readonly holding = signal(false);
  protected readonly question = signal<GateQuestion | null>(null);
  protected readonly retry = signal(false);
  protected readonly answer = signal('');
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly rng = new SeededRng();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  protected hold(e: PointerEvent): void {
    e.preventDefault();
    this.clear();
    this.holding.set(true);
    this.timer = setTimeout(() => {
      this.holding.set(false);
      this.answer.set('');
      this.question.set(createGateQuestion(this.rng));
    }, GATE_HOLD_MS);
  }

  protected release(): void {
    this.clear();
    this.holding.set(false);
  }

  protected submit(q: GateQuestion): void {
    if (checkGate(q, this.answer())) {
      this.question.set(null);
      this.opened.emit();
      return;
    }
    this.answer.set('');
    this.retry.set(false);
    queueMicrotask(() => this.retry.set(true));
    this.question.set(createGateQuestion(this.rng));
  }

  protected close(): void {
    this.question.set(null);
  }

  private clear(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
