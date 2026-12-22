import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackupSection } from '../parent/backup-section';
import { SettingsSection } from '../parent/settings-section';
import { TodaySection } from '../parent/today-section';
import { UpdateNotice } from '../parent/update-notice';

/** Szülői felület (kapu mögött). Itt van szöveg, mert a szülőnek szól. */
@Component({
  selector: 'app-parent-page',
  imports: [RouterLink, UpdateNotice, TodaySection, SettingsSection, BackupSection],
  host: { class: 'jk-scroll' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <a routerLink="/otthon">← Vissza a gyerekekhez</a>
      <h1>Szülői felület</h1>
    </header>
    <app-update-notice />
    <app-today-section #today />
    <app-settings-section />
    <app-backup-section (restored)="today.reload()" />
  `,
  styles: `
    :host {
      padding: max(20px, env(safe-area-inset-top)) max(24px, calc(50vw - 380px))
        max(24px, env(safe-area-inset-bottom));
      background: var(--jk-hill-mid);
    }
    header,
    a {
      color: var(--jk-cream);
    }
    a {
      display: inline-block;
      padding: 12px 0;
    }
    h1 {
      margin: 8px 0 20px;
    }
  `,
})
export class ParentPage {}
