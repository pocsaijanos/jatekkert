import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SOUND_SERVICE } from '../core/sound/sound.service';
import { ScreenTimeService } from '../services/screen-time.service';

/**
 * „Kezdjük!” képernyő: egyetlen nagy lejátszás-gomb, szöveg nélkül.
 * A koppintás oldja fel az AudioContextet (iOS csak felhasználói gesztusra engedi).
 */
@Component({
  selector: 'app-start',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <button type="button" aria-label="Kezdjük!" [disabled]="busy()" (click)="start()">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="56" fill="#f2b8c6" />
          <circle cx="60" cy="60" r="44" fill="#ffffff" />
          <path d="M48 36 L88 60 L48 84 Z" fill="#7fa56b" />
        </svg>
      </button>
    </main>
  `,
  styles: `
    main {
      height: 100dvh;
      display: grid;
      place-items: center;
    }
    button {
      width: 200px;
      height: 200px;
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

  protected async start(): Promise<void> {
    this.busy.set(true);
    await this.sound.unlock();
    this.sound.play('tap');
    this.time.begin();
    await this.router.navigateByUrl('/otthon');
    this.busy.set(false);
  }
}
