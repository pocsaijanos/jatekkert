import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Placement } from '../../art/figure';
import { landscape } from '../../art/landscape';
import { PaperFigure } from './paper-figure';

const SCREEN = { x: 0, y: 0, width: 1180, height: 820 };

/** Teljes képernyős papírtáj a gyerekoldalak mögé (ugyanaz, mint a játékokban). */
@Component({
  selector: 'app-backdrop',
  imports: [PaperFigure],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-figure viewBox="0 0 1180 820" fit="xMidYMax slice" [parts]="parts" />`,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: -1;
    }
    app-figure {
      height: 100%;
    }
  `,
})
export class Backdrop {
  protected readonly parts: readonly Placement[] = [{ figure: landscape(SCREEN), x: 0, y: 0 }];
}
