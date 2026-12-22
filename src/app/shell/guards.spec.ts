import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, convertToParamMap } from '@angular/router';
import { PlatformService } from '../core/platform/platform.service';
import { gameGuard, installGuideGuard, standaloneGuard } from './guards';

function run(guard: typeof standaloneGuard, platform: Partial<PlatformService>) {
  TestBed.configureTestingModule({ providers: [{ provide: PlatformService, useValue: platform }] });
  const r = TestBed.runInInjectionContext(() => guard({} as never, {} as never));
  const router = TestBed.inject(Router);
  return r instanceof UrlTree ? router.serializeUrl(r) : r;
}

describe('guards', () => {
  it('csak ismert játék indítható, elgépelt címről az otthonba visz', () => {
    const go = (slug: string) =>
      TestBed.runInInjectionContext(() =>
        gameGuard({ paramMap: convertToParamMap({ slug }) } as never, {} as never),
      );
    expect(go('szobor')).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(go('sakk') as UrlTree)).toBe('/otthon');
  });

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
