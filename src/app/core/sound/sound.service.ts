import { InjectionToken } from '@angular/core';

/**
 * Effekthangok. Beszéd és hibahang nincs (lásd CLAUDE.md).
 * A `stretch` a no-go-ra koppintás barátságos reakciója, nem „rossz” hang.
 */
export type SoundName =
  'tap' | 'feed' | 'sleepHum' | 'stretch' | 'peek' | 'arrive' | 'ruleSwitch' | 'reward' | 'place';

export interface SoundService {
  /** Felhasználói gesztusból hívandó (iOS). Hibát nem dob: hang nélkül is megy a játék. */
  unlock(): Promise<void>;
  readonly unlocked: boolean;
  /** Fire-and-forget. Unlock előtt vagy kikapcsolva nem szól. */
  play(name: SoundName): void;
  setEnabled(enabled: boolean): void;
}

export const SOUND_SERVICE = new InjectionToken<SoundService>('SoundService');
