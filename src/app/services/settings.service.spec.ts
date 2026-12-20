import { TestBed } from '@angular/core/testing';
import { SOUND_SERVICE, SoundService } from '../core/sound/sound.service';
import { MemoryStore, provideMemoryData } from '../data/testing/memory-repositories';
import { SettingsService } from './settings.service';

function setup() {
  const store = new MemoryStore();
  const enabled: boolean[] = [];
  const sound = { setEnabled: (v: boolean) => enabled.push(v) } as unknown as SoundService;
  TestBed.configureTestingModule({
    providers: [provideMemoryData(store), { provide: SOUND_SERVICE, useValue: sound }],
  });
  return { svc: TestBed.inject(SettingsService), store, enabled };
}

describe('SettingsService', () => {
  it('üres tárolónál az alapértékek, és a hang be van kapcsolva', async () => {
    const { svc, enabled } = setup();
    await svc.load();
    expect(svc.settings()).toEqual({ soundEnabled: true, sessionLimitMin: 10 });
    expect(enabled).toEqual([true]);
  });

  it('a mentett értékeket tölti be, és a hangkapcsolót azonnal alkalmazza', async () => {
    const { svc, store, enabled } = setup();
    await store.set('sessionLimitMin', 15);
    await svc.load();
    expect(svc.settings().sessionLimitMin).toBe(15);
    await svc.set('soundEnabled', false);
    expect(await store.get('soundEnabled')).toBe(false);
    expect(svc.settings().soundEnabled).toBe(false);
    expect(enabled.at(-1)).toBe(false);
  });
});
