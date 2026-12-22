import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Placement } from '../art/figure';
import { BUSH } from '../art/figures';
import { SOUND_SERVICE } from '../core/sound/sound.service';
import { ScreenTimeService } from '../services/screen-time.service';
import { AWAKE_BUNNY, SLEEPING_BEAR } from './game-catalog';
import { Backdrop } from './ui/backdrop';
import { PaperFigure } from './ui/paper-figure';

/**
 * „Kezdjük!” képernyő: egyetlen nagy lejátszás-gomb, szöveg nélkül.
 * A koppintás oldja fel az AudioContextet (iOS csak felhasználói gesztusra engedi).
 */
@Component({
  selector: 'app-start',
  imports: [Backdrop, PaperFigure],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-backdrop />
    <main>
      <app-figure class="scene" viewBox="0 0 640 330" [parts]="scene" />
      <button type="button" aria-label="Kezdjük!" [disabled]="busy()" (click)="start()">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="56" fill="var(--jk-cream)" />
          <path
            d="M48 38 L84 60 L48 82 Z"
            fill="var(--jk-action)"
            stroke="var(--jk-action)"
            stroke-width="8"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </main>
  `,
  styles: `
    main {
      height: 100dvh;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 3vh;
    }
    .scene {
      width: min(70vw, 100vh);
    }
    button {
      width: 180px;
      height: 180px;
      padding: 0;
      border: 0;
      background: none;
      animation: breathe 2.4s ease-in-out infinite;
    }
    @keyframes breathe {
      50% {
        transform: scale(1.06);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      button {
        animation: none;
      }
    }
  `,
})
export class Start {
  private readonly sound = inject(SOUND_SERVICE);
  private readonly router = inject(Router);
  private readonly time = inject(ScreenTimeService);
  protected readonly busy = signal(false);
  protected readonly scene: readonly Placement[] = [
    { figure: AWAKE_BUNNY, x: 200, y: 268 },
    { figure: SLEEPING_BEAR, x: 440, y: 268 },
    { figure: BUSH, x: 320, y: 312, scale: 1.25 },
  ];

  protected async start(): Promise<void> {
    this.busy.set(true);
    await this.sound.unlock();
    this.sound.play('tap');
    this.time.begin();
    await this.router.navigateByUrl('/otthon');
    this.busy.set(false);
  }
}
