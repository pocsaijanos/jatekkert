import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Álló iPadnél: „fordítsd el” animáció szöveg nélkül. A játékok fekvő képernyőre készültek
 * (a közös játék két fele egymás mellett van), az iOS a manifest `orientation`-jét nem tartja be.
 * Csak CSS dönt (media query), így forgatáskor azonnal eltűnik.
 */
@Component({
  selector: 'app-rotate-hint',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="hint" aria-label="Fordítsd el az iPadet">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <g class="pad">
          <rect
            x="35"
            y="20"
            width="50"
            height="80"
            rx="8"
            fill="var(--jk-cream)"
            stroke="var(--jk-ink)"
            stroke-width="4"
          />
          <circle cx="60" cy="92" r="3" fill="var(--jk-ink)" />
        </g>
        <path
          d="M100 40 A44 44 0 0 1 96 86"
          fill="none"
          stroke="var(--jk-honey)"
          stroke-width="5"
          stroke-linecap="round"
        />
        <path
          d="M90 82 L97 90 L104 80"
          fill="none"
          stroke="var(--jk-honey)"
          stroke-width="5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>
  `,
  styles: `
    .hint {
      display: none;
    }
    @media (orientation: portrait) {
      .hint {
        position: fixed;
        inset: 0;
        z-index: 20;
        display: grid;
        place-items: center;
        background: var(--jk-sky);
      }
    }
    svg {
      width: min(50vw, 280px);
    }
    .pad {
      transform-origin: 60px 60px;
      animation: turn 2.4s ease-in-out infinite;
    }
    @keyframes turn {
      0%,
      30% {
        transform: rotate(0deg);
      }
      60%,
      100% {
        transform: rotate(90deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .pad {
        animation: none;
        transform: rotate(90deg);
      }
    }
  `,
})
export class RotateHint {}
