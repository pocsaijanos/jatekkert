import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ALLOW_BROWSER_KEY, PlatformService } from './platform.service';

function setup(win: Partial<Window>) {
  TestBed.configureTestingModule({
    providers: [{ provide: DOCUMENT, useValue: { defaultView: win } }],
  });
  return TestBed.inject(PlatformService);
}

const media = (matches: boolean) => (() => ({ matches })) as unknown as Window['matchMedia'];

describe('PlatformService', () => {
  it('display-mode: standalone esetén standalone', () => {
    expect(setup({ matchMedia: media(true), navigator: {} as Navigator }).isStandalone()).toBe(
      true,
    );
  });

  it('régi iOS: navigator.standalone', () => {
    expect(
      setup({ matchMedia: media(false), navigator: { standalone: true } as never }).isStandalone(),
    ).toBe(true);
  });

  it('Safari-tabban nem standalone', () => {
    expect(setup({ matchMedia: media(false), navigator: {} as Navigator }).isStandalone()).toBe(
      false,
    );
  });

  it('?bongeszo=1 a munkamenet végéig engedélyezi a böngészős futást', () => {
    sessionStorage.clear();
    const p = setup({
      matchMedia: media(false),
      navigator: {} as Navigator,
      location: { search: '?bongeszo=1' } as Location,
      sessionStorage,
    });
    expect(p.canPlay()).toBe(true);
    expect(sessionStorage.getItem(ALLOW_BROWSER_KEY)).toBe('1');
  });

  it('persist: ha már tartós, nem kér újra', async () => {
    const persist = vi.fn(async () => true);
    const p = setup({ navigator: { storage: { persisted: async () => true, persist } } as never });
    await expect(p.requestPersistentStorage()).resolves.toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it('persist: API nélkül false, hibát nem dob', async () => {
    await expect(setup({ navigator: {} as Navigator }).requestPersistentStorage()).resolves.toBe(
      false,
    );
  });
});
