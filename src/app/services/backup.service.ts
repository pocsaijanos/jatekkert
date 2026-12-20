import { DOCUMENT, Injectable, inject } from '@angular/core';
import { SNAPSHOT_STORE } from '../data/tokens';
import { parseBackup, toBackup } from '../domain/backup/backup';
import { ProfileService } from './profile.service';
import { SettingsService } from './settings.service';
import { WorldService } from './world.service';

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';
export type ImportOutcome =
  { readonly ok: true } | { readonly ok: false; readonly errors: readonly string[] };

/**
 * JSON export és import a szülői felülethez. A gyerekadat csak a szülő kezdeményezésére hagyja
 * el az eszközt, és akkor is csak oda, ahová ő megosztja (Fájlok, AirDrop).
 */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly store = inject(SNAPSHOT_STORE);
  private readonly profiles = inject(ProfileService);
  private readonly world = inject(WorldService);
  private readonly settings = inject(SettingsService);
  private readonly doc = inject(DOCUMENT);

  async exportFile(now = new Date()): Promise<File> {
    const backup = toBackup(await this.store.readAll(), now.toISOString());
    const name = `jatekkert-mentes-${now.toISOString().slice(0, 10)}.json`;
    return new File([JSON.stringify(backup)], name, { type: 'application/json' });
  }

  /** iPaden a megosztási lap (Fájlokba mentés, AirDrop); ahol nincs fájlmegosztás, letöltés. */
  async share(): Promise<ShareOutcome> {
    const file = await this.exportFile();
    const nav = this.doc.defaultView?.navigator;
    if (nav?.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: 'Játékkert mentés' });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
        throw err;
      }
    }
    this.download(file);
    return 'downloaded';
  }

  /**
   * Validál, migrál, majd egy tranzakcióban felülír. Hibás fájlnál semmi nem változik.
   * Utána a szolgáltatások újratöltik az állapotukat.
   */
  async importText(json: string): Promise<ImportOutcome> {
    const parsed = parseBackup(json);
    if (!parsed.ok) return parsed;
    const { app: _app, schemaVersion: _v, exportedAt: _at, ...snapshot } = parsed.backup;
    await this.store.replaceAll(snapshot);
    await Promise.all([this.profiles.load(), this.world.load(), this.settings.load()]);
    return { ok: true };
  }

  importFile(file: File): Promise<ImportOutcome> {
    return file.text().then((t) => this.importText(t));
  }

  private download(file: File): void {
    const url = URL.createObjectURL(file);
    const a = this.doc.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    // A kattintás szinkron indítja a letöltést, de Safarin a revoke-ot érdemes kicsit késleltetni.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
