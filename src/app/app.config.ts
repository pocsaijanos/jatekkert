import {
  ApplicationConfig,
  DOCUMENT,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { PlatformService } from './core/platform/platform.service';
import { provideDexieData } from './data/tokens';
import { ProfileService } from './services/profile.service';
import { SettingsService } from './services/settings.service';
import { WorldService } from './services/world.service';
import { SOUND_SERVICE } from './core/sound/sound.service';
import { WebAudioSoundService } from './core/sound/web-audio-sound.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    {
      provide: SOUND_SERVICE,
      useFactory: () =>
        new WebAudioSoundService(
          () => (typeof AudioContext === 'undefined' ? null : new AudioContext()),
          inject(DOCUMENT),
        ),
    },
    provideDexieData(),
    provideAppInitializer(() => {
      const platform = inject(PlatformService);
      // Nem várjuk meg: az indulást nem lassíthatja.
      if (platform.isStandalone()) void platform.requestPersistentStorage();
    }),
    provideAppInitializer(async () => {
      const profiles = inject(ProfileService);
      const world = inject(WorldService);
      const settings = inject(SettingsService);
      // Ha az IndexedDB nem elérhető (pl. privát mód), az app akkor is induljon el, üres állapottal.
      try {
        await Promise.all([profiles.load(), world.load(), settings.load()]);
      } catch (err) {
        console.error('Adatbetöltési hiba', err);
      }
    }),
  ],
};
