import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  afterNextRender,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { PlatformService } from '../core/platform/platform.service';
import { Placement } from '../art/figure';
import { AWAKE_BUNNY } from './game-catalog';
import { PaperFigure } from './ui/paper-figure';

/** A szülőnek szól (ő olvas): így teheti a kezdőképernyőre az appot. */
@Component({
  selector: 'app-install-guide',
  imports: [PaperFigure],
  host: { class: 'jk-scroll' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="jk-card">
      <app-figure class="logo" viewBox="-80 -250 160 260" [parts]="bunny" />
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
        <li>Indítsd a Játékkertet a kezdőképernyőn lévő nyuszis ikonról.</li>
      </ol>
      <p class="diag">{{ diag }}</p>
    </main>
  `,
  styles: `
    :host {
      background: var(--jk-hill-mid);
    }
    .logo {
      width: 110px;
    }
    .diag {
      margin-top: 32px;
      font-size: 12px;
      color: var(--jk-muted);
    }
    main {
      box-sizing: border-box;
      padding-block: 1.5rem;
      max-width: 36rem;
      margin: 5vh auto;
      padding-inline: 1.5rem;
      display: flex;
      flex-direction: column;
      justify-content: center;
      line-height: 1.5;
      font-size: 1.15rem;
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
      color: var(--jk-action);
    }
  `,
})
export class InstallGuide {
  protected readonly bunny: readonly Placement[] = [{ figure: AWAKE_BUNNY, x: 0, y: 0 }];
  /** Hibakereséshez: mit lát az app a futási módról (ha kezdőképernyőről indítva is ez az oldal jön). */
  protected readonly diag: string;
  private readonly platform = inject(PlatformService);
  private readonly router = inject(Router);

  constructor() {
    const win = inject(DOCUMENT).defaultView;
    this.diag = `${diagnose(win)} · indításkor: ${String(this.platform.firstStandaloneCheck)}`;
    // Ha az iPad a standalone jelzést csak az indulás után adja meg, a guard még nem látta:
    // itt újra megnézzük (rögtön, majd kicsit később), és továbbengedünk a kezdőre.
    const timers: ReturnType<typeof setTimeout>[] = [];
    const recheck = () => {
      if (this.platform.isStandalone()) void this.router.navigateByUrl('/', { replaceUrl: true });
    };
    afterNextRender(() => {
      recheck();
      timers.push(setTimeout(recheck, 300), setTimeout(recheck, 1500));
      win?.addEventListener('pageshow', recheck);
    });
    inject(DestroyRef).onDestroy(() => {
      timers.forEach(clearTimeout);
      win?.removeEventListener('pageshow', recheck);
    });
  }
}

function diagnose(win: Window | null): string {
  if (!win) return '';
  const modes = ['standalone', 'fullscreen', 'minimal-ui', 'browser'];
  const mode = modes.find((m) => win.matchMedia?.(`(display-mode: ${m})`).matches) ?? '?';
  const nav = (win.navigator as Navigator & { standalone?: boolean }).standalone;
  return `mód: ${mode} · navigator.standalone: ${String(nav)} · ${win.location.pathname}`;
}
