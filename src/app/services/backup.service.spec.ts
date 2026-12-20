import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SOUND_SERVICE } from '../core/sound/sound.service';
import { MemoryStore, provideMemoryData } from '../data/testing/memory-repositories';
import { initialWorld } from '../domain/world/world.logic';
import { BackupService } from './backup.service';
import { ProfileService } from './profile.service';
import { WorldService } from './world.service';

function setup(navigator: Partial<Navigator> = {}) {
  const store = new MemoryStore();
  store.profiles.set('boy', {
    id: 'boy',
    avatar: 'bear',
    color: '#9cc3e6',
    ageBand: 'preschool',
    createdAt: '2026-12-20T10:00:00Z',
  });
  store.world = initialWorld();
  const doc = document.implementation.createHTMLDocument();
  Object.defineProperty(doc, 'defaultView', { value: { navigator } });
  TestBed.configureTestingModule({
    providers: [
      provideMemoryData(store),
      { provide: DOCUMENT, useValue: doc },
      { provide: SOUND_SERVICE, useValue: { setEnabled: () => undefined } },
    ],
  });
  return {
    svc: TestBed.inject(BackupService),
    profiles: TestBed.inject(ProfileService),
    world: TestBed.inject(WorldService),
    store,
    doc,
  };
}

describe('BackupService', () => {
  it('az export fájl dátumozott nevű, és visszaimportálható', async () => {
    const { svc, store, profiles } = setup();
    const file = await svc.exportFile(new Date('2026-12-20T12:00:00Z'));
    expect(file.name).toBe('jatekkert-mentes-2026-12-20.json');

    store.profiles.clear();
    expect(await svc.importFile(file)).toEqual({ ok: true });
    expect([...store.profiles.keys()]).toEqual(['boy']);
    expect(profiles.profiles().map((p) => p.id)).toEqual(['boy']);
  });

  it('hibás fájlnál semmi nem változik', async () => {
    const { svc, store } = setup();
    const spy = vi.spyOn(store, 'replaceAll');
    const r = await svc.importText('{"app":"jatekkert","schemaVersion":1}');
    expect(r.ok).toBe(false);
    expect(spy).not.toHaveBeenCalled();
    expect([...store.profiles.keys()]).toEqual(['boy']);
  });

  it('import után a világ is újratöltődik', async () => {
    const { svc, world } = setup();
    const file = await svc.exportFile();
    await svc.importFile(file);
    expect(world.state()).toEqual(initialWorld());
  });

  it('iPad: a megosztási lapot használja', async () => {
    const share = vi.fn(async () => undefined);
    const { svc } = setup({ canShare: () => true, share });
    expect(await svc.share()).toBe('shared');
    expect(share).toHaveBeenCalledOnce();
  });

  it('a megosztás megszakítása nem hiba', async () => {
    const share = vi.fn(async () => {
      throw new DOMException('cancel', 'AbortError');
    });
    const { svc } = setup({ canShare: () => true, share });
    expect(await svc.share()).toBe('cancelled');
  });

  it('fájlmegosztás nélkül letöltés', async () => {
    const { svc, doc } = setup({});
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.fn();
    const orig = doc.createElement.bind(doc);
    vi.spyOn(doc, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag);
      if (tag === 'a') el.click = click;
      return el;
    });
    expect(await svc.share()).toBe('downloaded');
    expect(click).toHaveBeenCalledOnce();
  });
});
