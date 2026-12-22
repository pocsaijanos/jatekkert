import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { PlatformService } from '../../core/platform/platform.service';
import { BackupService } from '../../services/backup.service';

/** Mentés és visszatöltés. Az adat csak itt, a szülő kezdeményezésére hagyja el az eszközt. */
@Component({
  selector: 'app-backup-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="jk-card">
      <h2>Mentés</h2>
      <p>A játékok szintje és a beállítások csak ezen az iPaden vannak.</p>
      <div class="jk-row">
        <button type="button" class="jk-btn" (click)="export()">Mentés készítése</button>
        <label class="jk-btn">
          Visszatöltés
          <input type="file" accept="application/json,.json" (change)="import($event)" />
        </label>
      </div>
      <p role="status">{{ message() }}</p>
      @if (persisted() === false) {
        <p class="jk-muted">
          Az iPad helyhiánynál törölheti az adatokat, ezért időnként készíts mentést.
        </p>
      }
    </section>
  `,
  styles: `
    input {
      display: none;
    }
  `,
})
export class BackupSection {
  /** Sikeres visszatöltés: a többi résznek újra kell olvasnia az adatokat. */
  readonly restored = output<void>();

  private readonly backup = inject(BackupService);
  protected readonly message = signal('');
  protected readonly persisted = signal<boolean | null>(null);

  constructor() {
    void inject(PlatformService)
      .requestPersistentStorage()
      .then((p) => this.persisted.set(p));
  }

  protected async export(): Promise<void> {
    const outcome = await this.backup.share();
    this.message.set(
      { shared: 'Mentés elküldve.', downloaded: 'Mentés letöltve.', cancelled: '' }[outcome],
    );
  }

  protected async import(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !confirm('A visszatöltés minden mostani adatot lecserél. Folytatod?')) return;
    const r = await this.backup.importFile(file);
    this.message.set(
      r.ok ? 'Visszatöltve.' : `A fájl nem tölthető be: ${r.errors.slice(0, 3).join('; ')}`,
    );
    if (r.ok) this.restored.emit();
  }
}
