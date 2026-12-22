import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Placement } from '../../art/figure';
import { ZZZ } from '../../art/figures';
import { SOUND_SERVICE } from '../../core/sound/sound.service';
import { ScreenTimeService } from '../../services/screen-time.service';
import { GAME_CATALOG, GameSlug, SLEEPING_BEAR, TILE_VIEWBOX } from '../game-catalog';
import { Backdrop } from '../ui/backdrop';
import { PaperFigure } from '../ui/paper-figure';
import { ParentGate } from '../ui/parent-gate';
import { Sun } from '../ui/sun';

/**
 * Otthon: játékonként egy nagy, szöveg nélküli csempe. Ha lement a nap, alvó maci búcsúzik: a kör,
 * ami épp fut, nem szakad félbe, de újat már nem lehet kezdeni.
 */
@Component({
  selector: 'app-home-page',
  imports: [Backdrop, PaperFigure, Sun, ParentGate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-backdrop />
    <header>
      <app-sun class="sun" [progress]="time.progress()" />
      <app-parent-gate (opened)="openParent()" />
    </header>

    <main>
      @if (time.over()) {
        <app-figure
          class="goodbye"
          role="img"
          aria-label="Mára ennyi"
          viewBox="-140 -250 300 280"
          [parts]="goodbye"
        />
      } @else {
        @for (game of catalog; track game.slug) {
          <button
            type="button"
            class="tile"
            [attr.aria-label]="game.label"
            (click)="play(game.slug)"
          >
            <app-figure [viewBox]="tileViewBox" fit="xMidYMax slice" [parts]="game.tile" />
          </button>
        }
      }
    </main>
  `,
  styles: `
    :host {
      /* A csempe a képernyőhöz igazodik (fekvő és álló iPad, mini is), de 150 pt alá nem megy. */
      --tile: clamp(150px, min(27vw, 44vh), 340px);
      display: flex;
      flex-direction: column;
      height: 100dvh;
      box-sizing: border-box;
      padding: max(16px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right))
        max(16px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .sun {
      width: 150px;
      height: 100px;
    }
    main {
      flex: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 28px;
      align-content: center;
      justify-content: center;
    }
    .tile {
      width: var(--tile);
      height: calc(var(--tile) * 0.94);
      padding: 0;
      overflow: hidden;
      border: 8px solid var(--jk-cream);
      border-radius: 36px;
      background: var(--jk-sky);
      box-shadow:
        3px 6px 0 rgb(0 0 0 / 0.16),
        6px 12px 14px rgb(0 0 0 / 0.22);
      transition: transform 0.15s;
    }
    .tile:active {
      transform: scale(0.96);
    }
    .tile app-figure {
      height: 100%;
    }
    .goodbye {
      width: min(60vw, 60vh);
    }
  `,
})
export class HomePage {
  protected readonly time = inject(ScreenTimeService);
  private readonly router = inject(Router);
  private readonly sound = inject(SOUND_SERVICE);

  protected readonly catalog = GAME_CATALOG;
  protected readonly tileViewBox = TILE_VIEWBOX;
  protected readonly goodbye: readonly Placement[] = [
    { figure: SLEEPING_BEAR, x: 0, y: 0 },
    { figure: ZZZ, x: 66, y: -180 },
  ];

  constructor() {
    this.time.ensureStarted();
  }

  protected play(slug: GameSlug): void {
    // A nap a csempék kirajzolása óta lemehetett: ilyenkor már nem indul új kör.
    if (this.time.over()) return;
    this.sound.play('tap');
    void this.router.navigate(['/jatek', slug]);
  }

  protected openParent(): void {
    void this.router.navigateByUrl('/szulo');
  }
}
