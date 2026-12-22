import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Layer, Placement, SHADOWS } from '../../art/figure';
import { css } from '../../art/palette';

/** Papírfigurák SVG-ben, ugyanabból a leírásból, amiből a játékok Pixi-rajza készül. */
@Component({
  selector: 'app-figure',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="viewBox()" [attr.preserveAspectRatio]="fit()" aria-hidden="true">
      @for (p of placed(); track $index) {
        <g [attr.transform]="p.transform">
          @for (l of p.layers; track $index) {
            <path
              [attr.d]="l.d"
              [attr.fill]="l.fill"
              [attr.stroke]="l.stroke"
              [attr.stroke-width]="l.width"
              [attr.opacity]="l.opacity"
              [attr.transform]="l.shift"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          }
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class PaperFigure {
  readonly parts = input.required<readonly Placement[]>();
  readonly viewBox = input.required<string>();
  /** `preserveAspectRatio`: a háttérnél `slice`, hogy kitöltse a képernyőt. */
  readonly fit = input('xMidYMid meet');

  protected readonly placed = computed(() =>
    this.parts().map((p) => ({
      transform: `translate(${p.x} ${p.y}) rotate(${p.rotate ?? 0}) scale(${p.scale ?? 1})`,
      layers: p.figure.flatMap((l) => [...shadows(l), top(l)]),
    })),
  );
}

const paint = (l: Layer, color: (own: number) => string) => ({
  d: l.d,
  fill: l.fill === undefined ? 'none' : color(l.fill),
  stroke: l.stroke ? color(l.stroke.color) : null,
  width: l.stroke?.width ?? null,
});

const top = (l: Layer) => ({ ...paint(l, css), opacity: null, shift: null });

const shadows = (l: Layer) =>
  l.cast
    ? SHADOWS.map((s) => ({
        ...paint(l, () => '#000'),
        opacity: s.alpha,
        shift: `translate(${s.dx} ${s.dy})`,
      }))
    : [];
