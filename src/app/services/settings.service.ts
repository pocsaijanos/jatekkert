import { Injectable, inject, signal } from '@angular/core';
import { SOUND_SERVICE } from '../core/sound/sound.service';
import { SETTINGS_REPOSITORY } from '../data/tokens';
import { DEFAULT_SESSION_LIMIT_MIN } from '../domain/parent/session-timer';
import { Settings } from '../domain/repositories';

export const DEFAULT_SETTINGS: Settings = {
  soundEnabled: true,
  sessionLimitMin: DEFAULT_SESSION_LIMIT_MIN,
};

/** Szülői beállítások signalként. A hang kapcsolása azonnal a SoundService-re is hat. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly repo = inject(SETTINGS_REPOSITORY);
  private readonly sound = inject(SOUND_SERVICE);
  private readonly _settings = signal<Settings>(DEFAULT_SETTINGS);

  readonly settings = this._settings.asReadonly();

  async load(): Promise<void> {
    const [soundEnabled, sessionLimitMin] = await Promise.all([
      this.repo.get('soundEnabled'),
      this.repo.get('sessionLimitMin'),
    ]);
    this.apply({
      soundEnabled: soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
      sessionLimitMin: sessionLimitMin ?? DEFAULT_SETTINGS.sessionLimitMin,
    });
  }

  async set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
    await this.repo.set(key, value);
    this.apply({ ...this._settings(), [key]: value });
  }

  private apply(s: Settings): void {
    this._settings.set(s);
    this.sound.setEnabled(s.soundEnabled);
  }
}
