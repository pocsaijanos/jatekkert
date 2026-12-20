import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';

/** A szülőnek szól (ő olvas): így teheti a kezdőképernyőre az appot. */
@Component({
  selector: 'app-install-guide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <svg class="logo" viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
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
      <h1>Tedd a kezdőképernyőre!</h1>
      <p>
        A Játékkert a kezdőképernyőről indítva működik: így offline is fut, és a játékok emléke
        megmarad.
      </p>
      <ol>
        <li>
          Koppints a Safari
          <svg class="icon" viewBox="0 0 24 24" aria-label="Megosztás">
            <path
              d="M12 3v12M7 8l5-5 5 5"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
            <path
              d="M5 11v9h14v-9"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linejoin="round"
            />
          </svg>
          <strong>Megosztás</strong> gombjára.
        </li>
        <li>Válaszd a <strong>Főképernyőhöz adás</strong> pontot.</li>
        <li>Indítsd a Játékkertet a kezdőképernyőn lévő virág ikonról.</li>
      </ol>
      <p class="diag">{{ diag }}</p>
    </main>
  `,
  styles: `
    .diag {
      margin-top: 32px;
      font-size: 12px;
      color: #9a9586;
    }
    main {
      height: 100dvh;
      max-width: 36rem;
      margin: 0 auto;
      padding: 0 1.5rem;
      display: flex;
      flex-direction: column;
      justify-content: center;
      line-height: 1.5;
      font-size: 1.2rem;
    }
    h1 {
      margin: 0.5rem 0;
    }
    li {
      margin: 0.5rem 0;
    }
    .icon {
      width: 1.3em;
      height: 1.3em;
      vertical-align: -0.25em;
      color: #2f6fd6;
    }
  `,
})
export class InstallGuide {
  protected readonly petals = [0, 72, 144, 216, 288];
  /** Hibakereséshez: mit lát az app a futási módról (ha kezdőképernyőről indítva is ez az oldal jön). */
  protected readonly diag = diagnose(inject(DOCUMENT).defaultView);
}

function diagnose(win: Window | null): string {
  if (!win) return '';
  const modes = ['standalone', 'fullscreen', 'minimal-ui', 'browser'];
  const mode = modes.find((m) => win.matchMedia?.(`(display-mode: ${m})`).matches) ?? '?';
  const nav = (win.navigator as Navigator & { standalone?: boolean }).standalone;
  return `mód: ${mode} · navigator.standalone: ${String(nav)} · ${win.location.pathname}`;
}
