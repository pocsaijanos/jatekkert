import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  input,
  signal,
} from '@angular/core';
import { PALETTE, css } from '../../art/palette';

/** Az alkony két árnyalata csak itt fordul elő; a nap mindkettőn ≥ 3:1. */
const DUSK = 0x6b4a5e;
const NIGHTFALL = 0x4a3f63;

/**
 * Lemenő nap: az alkalom idejét mutatja szám nélkül. 0-nál fent jár, 1-nél lement, és kijön a hold.
 * Lassan, 5 másodpercenként mozdul: nem visszaszámláló, nem sürget.
 */
@Component({
  selector: 'app-sun',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 120 80"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      [class.ready]="ready()"
    >
      <rect width="120" height="80" [attr.fill]="sky()" />
      @if (progress() < 1) {
        <circle cx="60" [attr.cy]="sunY()" r="16" fill="var(--jk-honey)" />
      } @else {
        <circle cx="74" cy="24" r="12" fill="var(--jk-cream)" />
        <circle cx="80" cy="20" r="11" [attr.fill]="sky()" />
      }
      <path d="M0 62 Q30 52 60 60 T120 58 V80 H0 Z" fill="var(--jk-leaf)" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      border: 5px solid var(--jk-cream);
      border-radius: 24px;
    }
    /* Csak az első rajz után animál: induláskor nincs „felkelő nap” vagy színátmenet. */
    .ready circle,
    .ready rect {
      transition:
        cy 4s linear,
        fill 4s linear;
    }
  `,
})
export class Sun {
  readonly progress = input.required<number>();
  protected readonly ready = signal(false);

  constructor() {
    afterNextRender(() => requestAnimationFrame(() => this.ready.set(true)));
  }

  protected readonly sunY = computed(() => 18 + this.progress() * 52);
  protected readonly sky = computed(() => {
    const p = this.progress();
    if (p >= 1) return css(PALETTE.sky);
    return css(p < 0.6 ? PALETTE.moon : p < 0.85 ? DUSK : NIGHTFALL);
  });
}
