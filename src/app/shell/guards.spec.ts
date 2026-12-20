import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { PlatformService } from '../core/platform/platform.service';
import { installGuideGuard, standaloneGuard } from './guards';

function run(guard: typeof standaloneGuard, platform: Partial<PlatformService>) {
  TestBed.configureTestingModule({ providers: [{ provide: PlatformService, useValue: platform }] });
  const r = TestBed.runInInjectionContext(() => guard({} as never, {} as never));
  const router = TestBed.inject(Router);
  return r instanceof UrlTree ? router.serializeUrl(r) : r;
}

describe('guards', () => {
  it('kezdőképernyőről indítva a telepítési útmutató a kezdőre visz', () => {
    expect(run(installGuideGuard, { isStandalone: () => true })).toBe('/');
  });

  it('Safari-tabban a telepítési útmutató megjelenik', () => {
    expect(run(installGuideGuard, { isStandalone: () => false })).toBe(true);
  });

  it('játszani nem lehet Safari-tabban: útmutatóra visz', () => {
    expect(run(standaloneGuard, { canPlay: () => false })).toBe('/telepites');
  });

  it('standalone módban játszani lehet', () => {
    expect(run(standaloneGuard, { canPlay: () => true })).toBe(true);
  });
});
