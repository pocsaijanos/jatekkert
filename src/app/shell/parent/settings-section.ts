import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SettingsService } from '../../services/settings.service';

const LIMITS = [5, 10, 15, 20] as const;

@Component({
  selector: 'app-settings-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="jk-card">
      <h2>Beállítások</h2>
      <label class="jk-row">
        <input
          #sound
          type="checkbox"
          [checked]="settings.settings().soundEnabled"
          (change)="settings.set('soundEnabled', sound.checked)"
        />
        Hangok
      </label>
      <p id="limit-label">Egy alkalom hossza (a lemenő nap ehhez igazodik):</p>
      <div class="jk-row" role="radiogroup" aria-labelledby="limit-label">
        @for (m of limits; track m) {
          <button
            type="button"
            role="radio"
            class="jk-btn"
            [class.primary]="settings.settings().sessionLimitMin === m"
            [attr.aria-checked]="settings.settings().sessionLimitMin === m"
            (click)="settings.set('sessionLimitMin', m)"
          >
            {{ m }} perc
          </button>
        }
      </div>
    </section>
  `,
  styles: `
    input {
      width: 28px;
      height: 28px;
      accent-color: var(--jk-action);
    }
  `,
})
export class SettingsSection {
  protected readonly settings = inject(SettingsService);
  protected readonly limits = LIMITS;
}
