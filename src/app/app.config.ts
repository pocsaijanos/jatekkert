import {
  ApplicationConfig,
  DOCUMENT,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { PlatformService } from './core/platform/platform.service';
import { SOUND_SERVICE } from './core/sound/sound.service';
import { WebAudioSoundService } from './core/sound/web-audio-sound.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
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
    provideAppInitializer(() => {
      const platform = inject(PlatformService);
      // Nem várjuk meg: az indulást nem lassíthatja.
      if (platform.isStandalone()) void platform.requestPersistentStorage();
    }),
  ],
};
