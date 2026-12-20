import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

/**
 * Ideiglenes kezdőoldal az 1. lépéshez: azt mutatja, hogy a deploy él,
 * és hogy az app kezdőképernyőről (standalone módban) fut-e.
 * A 2. lépésben a valódi telepítési útmutató és a profilválasztó váltja fel.
 */
@Component({
  selector: 'app-hello',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <svg viewBox="0 0 120 120" width="160" height="160" aria-hidden="true">
        <rect x="56" y="60" width="8" height="50" rx="4" fill="#7fa56b" />
        @for (a of petals; track a) {
          <ellipse
            cx="60"
            cy="34"
            rx="14"
            ry="22"
            fill="#f2b8c6"
            [attr.transform]="'rotate(' + a + ' 60 56)'"
          />
        }
        <circle cx="60" cy="56" r="14" fill="#f6d77a" />
      </svg>
      <h1>Játékkert</h1>
      <p class="status" [class.ok]="standalone()">
        {{
          standalone()
            ? 'Kezdőképernyőről fut ✓'
            : 'Böngészőben fut – Megosztás › Főképernyőhöz adás'
        }}
      </p>
    </main>
  `,
  styles: `
    main {
      height: 100dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
    }
    h1 {
      margin: 0;
      font-size: 3rem;
    }
    .status {
      opacity: 0.7;
    }
    .status.ok {
      opacity: 1;
    }
  `,
})
export class Hello {
  protected readonly petals = [0, 72, 144, 216, 288];
  protected readonly standalone = signal(isStandalone());
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}
