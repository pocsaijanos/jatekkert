import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PlatformService } from '../core/platform/platform.service';
import { SOUND_SERVICE } from '../core/sound/sound.service';

/** Safari-tabban a telepítési útmutatóra visz (a tárolók külön vannak, ott ne gyűljön adat). */
export const standaloneGuard: CanActivateFn = () =>
  inject(PlatformService).canPlay() || inject(Router).parseUrl('/telepites');

/**
 * A telepítési útmutató kezdőképernyőről indítva nem jelenhet meg. Ha a szülő a Safari-tabban az
 * útmutatón állva adta hozzá az appot, az iOS ezt az URL-t mentheti el indulási címként: ilyenkor is
 * a kezdőképernyőre kell jutni.
 */
export const installGuideGuard: CanActivateFn = () =>
  !inject(PlatformService).isStandalone() || inject(Router).parseUrl('/');

/** Játék csak a „Kezdjük!” után indulhat, mert a hangot csak gesztus oldhatja fel (iOS). Újratöltéskor vissza a kezdőre. */
export const startedGuard: CanActivateFn = () =>
  inject(SOUND_SERVICE).unlocked || inject(Router).parseUrl('/');
