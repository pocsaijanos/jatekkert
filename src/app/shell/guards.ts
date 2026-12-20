import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PlatformService } from '../core/platform/platform.service';
import { SOUND_SERVICE } from '../core/sound/sound.service';

/** Safari-tabban a telepítési útmutatóra visz (a tárolók külön vannak, ott ne gyűljön adat). */
export const standaloneGuard: CanActivateFn = () =>
  inject(PlatformService).canPlay() || inject(Router).parseUrl('/telepites');

/** Játék csak a „Kezdjük!” után indulhat, mert a hangot csak gesztus oldhatja fel (iOS). Újratöltéskor vissza a kezdőre. */
export const startedGuard: CanActivateFn = () =>
  inject(SOUND_SERVICE).unlocked || inject(Router).parseUrl('/');
