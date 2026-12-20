import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AvatarId } from '../../domain/model';

/** Profil-avatár: a fej a profil színe, a fül/jellemző forma avatáronként. Kódban rajzolt SVG. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g [attr.fill]="color()" class="f">
        @switch (avatar()) {
          @case ('bunny') {
            <ellipse cx="38" cy="22" rx="9" ry="22" />
            <ellipse cx="62" cy="22" rx="9" ry="22" />
          }
          @case ('bear') {
            <circle cx="28" cy="36" r="12" />
            <circle cx="72" cy="36" r="12" />
          }
          @case ('fox') {
            <path d="M22 50 L28 16 L46 36 Z" />
            <path d="M78 50 L72 16 L54 36 Z" />
          }
          @case ('owl') {
            <path d="M26 44 L30 20 L44 36 Z" />
            <path d="M74 44 L70 20 L56 36 Z" />
          }
          @case ('hedgehog') {
            <path d="M18 60 L24 32 L34 48 L42 24 L50 44 L58 24 L66 48 L76 32 L82 60 Z" />
          }
          @case ('frog') {
            <circle cx="34" cy="38" r="12" />
            <circle cx="66" cy="38" r="12" />
          }
        }
      </g>
      <circle cx="50" cy="62" r="30" [attr.fill]="color()" />
      <circle cx="40" cy="58" r="4" fill="#3d4a3a" />
      <circle cx="60" cy="58" r="4" fill="#3d4a3a" />
      <ellipse cx="50" cy="70" rx="6" ry="4" fill="#3d4a3a" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      width: 100%;
      height: 100%;
    }
    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    .f {
      filter: brightness(0.88);
    }
  `,
})
export class Avatar {
  readonly avatar = input.required<AvatarId>();
  readonly color = input.required<string>();
}
