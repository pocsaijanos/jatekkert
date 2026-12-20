import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  input,
  signal,
} from '@angular/core';

/**
 * Lemenő nap: az alkalom idejét mutatja szám nélkül. 0-nál fent jár, 1-nél lement, és kijön a hold.
 * Lassan, 5 másodpercenként mozdul: nem visszaszámláló, nem sürget.
 */
@Component({
  selector: 'app-sun',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 120 80" aria-hidden="true" [class.ready]="ready()">
      <rect width="120" height="80" rx="16" [attr.fill]="sky()" />
      @if (progress() < 1) {
        <circle cx="60" [attr.cy]="sunY()" r="16" fill="#f6c94a" />
      } @else {
        <circle cx="74" cy="24" r="12" fill="#f4f1de" />
        <circle cx="80" cy="20" r="11" [attr.fill]="sky()" />
      }
      <path d="M0 62 Q30 52 60 60 T120 58 V80 H0 Z" fill="#7fa56b" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      width: 100%;
      height: 100%;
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
    if (p >= 1) return '#5a6a96';
    return p < 0.6 ? '#bfe0f5' : p < 0.85 ? '#f5d3b0' : '#e9a98f';
  });
}
