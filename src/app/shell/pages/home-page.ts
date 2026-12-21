import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SOUND_SERVICE } from '../../core/sound/sound.service';
import { PlayerProfile } from '../../domain/model';
import { ProfileService } from '../../services/profile.service';
import { ScreenTimeService } from '../../services/screen-time.service';
import { WorldService } from '../../services/world.service';
import { Avatar } from '../ui/avatar';
import { ParentGate } from '../ui/parent-gate';
import { Sun } from '../ui/sun';

/**
 * Otthon: nagy, szöveg nélküli csempék. Szobor és Útvonal csempe minden óvodás profilhoz, közös csempe
 * (ha van húg és báty), kert csempe. Ha lement a nap, csak a kert és a búcsú marad: a kör, ami
 * épp fut, nem szakad félbe, de újat nem lehet kezdeni.
 */
@Component({
  selector: 'app-home-page',
  imports: [Avatar, Sun, ParentGate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <app-sun class="sun" [progress]="time.progress()" />
      <app-parent-gate (opened)="go('/szulo')" />
    </header>

    <main>
      @if (!profiles.profiles().length) {
        <p class="parent-note">
          Szülőknek: a fogaskereket nyomva tartva hozzatok létre profilt a gyerekeknek.
        </p>
      } @else if (time.over()) {
        <div class="goodbye" aria-label="Mára ennyi">
          <svg viewBox="0 0 200 140" aria-hidden="true">
            <ellipse cx="100" cy="120" rx="80" ry="14" fill="#c7dba9" />
            <ellipse cx="100" cy="98" rx="52" ry="30" fill="#c9733d" />
            <circle cx="142" cy="86" r="22" fill="#c9733d" />
            <path d="M132 86 q6 5 12 0" stroke="#3d4a3a" stroke-width="3" fill="none" />
            <text x="160" y="50" font-size="22" fill="#8fa0c4" font-weight="700">z</text>
            <text x="172" y="30" font-size="28" fill="#8fa0c4" font-weight="700">z</text>
          </svg>
        </div>
        <div class="tiles">
          <button type="button" class="tile garden" aria-label="Kert" (click)="go('/kert')">
            <svg viewBox="0 0 160 140" aria-hidden="true">
              <rect x="10" y="90" width="140" height="40" rx="18" fill="#c7dba9" />
              <rect x="40" y="56" width="6" height="40" fill="#6f9a5d" />
              <circle cx="43" cy="50" r="14" fill="#e8768f" />
              <circle cx="43" cy="50" r="6" fill="#f6d77a" />
              <rect x="100" y="60" width="10" height="36" fill="#8c5a3c" />
              <circle cx="105" cy="46" r="26" fill="#6f9a5d" />
              <circle cx="96" cy="44" r="5" fill="#e2574c" />
              <circle cx="112" cy="52" r="5" fill="#e2574c" />
            </svg>
          </button>
        </div>
      } @else {
        <div class="tiles">
          @for (p of preschool(); track p.id) {
            <button
              type="button"
              class="tile"
              [style.background]="p.color"
              aria-label="Szobor"
              (click)="play('/jatek/szobor/' + p.id)"
            >
              <span class="who"><app-avatar [avatar]="p.avatar" [color]="p.color" /></span>
              <svg viewBox="0 0 160 140" aria-hidden="true">
                <ellipse cx="80" cy="112" rx="70" ry="30" fill="#7fa56b" />
                <ellipse cx="62" cy="58" rx="13" ry="30" fill="#f4f1ee" />
                <ellipse cx="94" cy="58" rx="13" ry="30" fill="#f4f1ee" />
                <circle cx="78" cy="88" r="30" fill="#f4f1ee" />
                <circle cx="68" cy="84" r="4" fill="#3d4a3a" />
                <circle cx="88" cy="84" r="4" fill="#3d4a3a" />
                <ellipse cx="40" cy="108" rx="40" ry="26" fill="#6f9a5d" />
                <ellipse cx="120" cy="108" rx="40" ry="26" fill="#6f9a5d" />
              </svg>
            </button>
          }
          @for (p of preschool(); track p.id) {
            <button
              type="button"
              class="tile path"
              [style.background]="p.color"
              aria-label="Útvonal"
              (click)="play('/jatek/utvonal/' + p.id)"
            >
              <span class="who"><app-avatar [avatar]="p.avatar" [color]="p.color" /></span>
              <svg viewBox="0 0 160 140" aria-hidden="true">
                <path
                  d="M18 110 C 50 40, 90 130, 128 64"
                  fill="none"
                  stroke="#e3cfa5"
                  stroke-width="22"
                  stroke-linecap="round"
                />
                <path
                  d="M18 110 C 50 40, 90 130, 128 64"
                  fill="none"
                  stroke="#f6eedb"
                  stroke-width="5"
                  stroke-dasharray="2 12"
                  stroke-linecap="round"
                />
                <rect
                  x="112"
                  y="40"
                  width="36"
                  height="26"
                  rx="4"
                  fill="#f3e3c3"
                  stroke="#3d4a3a"
                  stroke-width="3"
                />
                <path
                  d="M106 42 L130 20 L154 42 Z"
                  fill="#c0574c"
                  stroke="#3d4a3a"
                  stroke-width="3"
                />
                <ellipse
                  cx="32"
                  cy="98"
                  rx="17"
                  ry="14"
                  fill="#e2574c"
                  stroke="#3d4a3a"
                  stroke-width="3"
                />
                <circle cx="44" cy="88" r="7" fill="#3d4a3a" />
                <circle cx="27" cy="93" r="3" fill="#3d4a3a" />
                <circle cx="33" cy="104" r="3" fill="#3d4a3a" />
              </svg>
            </button>
          }
          @if (profiles.coopReady()) {
            <button
              type="button"
              class="tile coop"
              aria-label="Kukucs-Etetés"
              (click)="play('/jatek/kukucs')"
            >
              <span class="pair">
                @for (p of pair(); track p.id) {
                  <span class="who"><app-avatar [avatar]="p.avatar" [color]="p.color" /></span>
                }
              </span>
              <svg viewBox="0 0 160 140" aria-hidden="true">
                <ellipse cx="80" cy="112" rx="70" ry="30" fill="#7fa56b" />
                <ellipse cx="62" cy="58" rx="13" ry="30" fill="#f4f1ee" />
                <ellipse cx="94" cy="58" rx="13" ry="30" fill="#f4f1ee" />
                <circle cx="78" cy="88" r="30" fill="#f4f1ee" />
                <circle cx="68" cy="84" r="4" fill="#3d4a3a" />
                <circle cx="88" cy="84" r="4" fill="#3d4a3a" />
                <ellipse cx="40" cy="108" rx="40" ry="26" fill="#6f9a5d" />
                <ellipse cx="120" cy="108" rx="40" ry="26" fill="#6f9a5d" />
              </svg>
            </button>
          }
          <button
            type="button"
            class="tile garden"
            [class.waiting]="world.state().pendingRewards.length"
            aria-label="Kert"
            (click)="go('/kert')"
          >
            <svg viewBox="0 0 160 140" aria-hidden="true">
              <rect x="10" y="90" width="140" height="40" rx="18" fill="#c7dba9" />
              <rect x="40" y="56" width="6" height="40" fill="#6f9a5d" />
              <circle cx="43" cy="50" r="14" fill="#e8768f" />
              <circle cx="43" cy="50" r="6" fill="#f6d77a" />
              <rect x="100" y="60" width="10" height="36" fill="#8c5a3c" />
              <circle cx="105" cy="46" r="26" fill="#6f9a5d" />
              <circle cx="96" cy="44" r="5" fill="#e2574c" />
              <circle cx="112" cy="52" r="5" fill="#e2574c" />
            </svg>
          </button>
        </div>
      }
    </main>
  `,
  styles: `
    :host {
      /* A csempe mérete a képernyőhöz igazodik (fekvő és álló iPad, mini is), de 120 pt alá nem megy. */
      --tile: clamp(120px, min(20vw, 30vh), 230px);
      display: flex;
      flex-direction: column;
      height: 100dvh;
      background: #fbf8f1;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding: max(16px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) 0
        max(20px, env(safe-area-inset-left));
    }
    .sun {
      width: clamp(110px, 14vw, 160px);
      aspect-ratio: 3 / 2;
    }
    main {
      flex: 1;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 24px;
    }
    .tiles {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: calc(var(--tile) * 0.15);
      padding: calc(var(--tile) * 0.1);
    }
    .tile {
      position: relative;
      width: var(--tile);
      height: var(--tile);
      border: 0;
      border-radius: calc(var(--tile) * 0.16);
      background: #f2e6d2;
      box-shadow: 0 6px 0 rgb(61 74 58 / 0.12);
      padding: calc(var(--tile) * 0.09);
      display: grid;
      place-items: center;
    }
    .tile:active {
      transform: translateY(4px);
      box-shadow: 0 2px 0 rgb(61 74 58 / 0.12);
    }
    .tile svg {
      width: 100%;
      height: 100%;
    }
    .who {
      position: absolute;
      top: calc(var(--tile) * -0.08);
      left: calc(var(--tile) * -0.08);
      width: calc(var(--tile) * 0.38);
      height: calc(var(--tile) * 0.38);
    }
    .pair .who:nth-child(2) {
      left: auto;
      right: calc(var(--tile) * -0.08);
    }
    .coop {
      background: #dfe9d0;
    }
    .garden {
      background: #e3eef7;
    }
    .garden.waiting {
      animation: breathe 2.4s ease-in-out infinite;
    }
    @keyframes breathe {
      50% {
        transform: scale(1.05);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .garden.waiting {
        animation: none;
      }
    }
    .goodbye svg {
      width: min(260px, 40vw);
    }
    .parent-note {
      max-width: 420px;
      text-align: center;
      font-size: 20px;
      color: #6b6658;
    }
  `,
})
export class HomePage {
  protected readonly profiles = inject(ProfileService);
  protected readonly world = inject(WorldService);
  protected readonly time = inject(ScreenTimeService);
  private readonly router = inject(Router);
  private readonly sound = inject(SOUND_SERVICE);

  protected readonly preschool = computed(() => this.profiles.byAge('preschool'));
  protected readonly pair = computed((): PlayerProfile[] =>
    [this.profiles.byAge('toddler')[0], this.profiles.byAge('preschool')[0]].filter(
      (p): p is PlayerProfile => !!p,
    ),
  );

  constructor() {
    this.time.ensureStarted();
  }

  protected play(url: string): void {
    // A nap a csempék kirajzolása óta lemehetett: ilyenkor már nem indul új kör.
    if (this.time.over()) return;
    this.sound.play('tap');
    void this.router.navigateByUrl(url);
  }

  protected go(url: string): void {
    this.sound.play('tap');
    void this.router.navigateByUrl(url);
  }
}
