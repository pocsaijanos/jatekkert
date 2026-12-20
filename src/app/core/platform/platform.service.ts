import { DOCUMENT, Injectable, inject, isDevMode } from '@angular/core';

/** Böngészőben (nem kezdőképernyőről) futtatás engedélyezése teszteléshez: `?bongeszo=1`. A munkamenet végéig él. */
export const ALLOW_BROWSER_KEY = 'jatekkert-allow-browser';

type StandaloneNavigator = Navigator & { standalone?: boolean };

/**
 * Futási környezet: standalone mód és tartós tárhely.
 * Az iOS-en a Safari-tab és a kezdőképernyős app tárolója külön van, ezért a játék csak standalone módban fut.
 */
@Injectable({ providedIn: 'root' })
export class PlatformService {
  private readonly win = inject(DOCUMENT).defaultView!;

  /** Az első ellenőrzés eredménye (hibakereséshez: iPaden indításkor eltérhet a későbbitől). */
  firstStandaloneCheck: boolean | null = null;

  isStandalone(): boolean {
    const result =
      this.win.matchMedia?.('(display-mode: standalone)').matches === true ||
      (this.win.navigator as StandaloneNavigator).standalone === true;
    this.firstStandaloneCheck ??= result;
    return result;
  }

  /** Játszhat-e: standalone módban, devben vagy `?bongeszo=1` esetén. */
  canPlay(): boolean {
    return this.isStandalone() || this.browserAllowed() || isDevMode();
  }

  /** Kéri, hogy a böngésző ne törölje az IndexedDB-t tárhelyhiánykor. A visszatérési érték a szülői felületre kerül. */
  async requestPersistentStorage(): Promise<boolean> {
    try {
      const storage = this.win.navigator.storage;
      if (!storage?.persist) return false;
      return (await storage.persisted?.()) || (await storage.persist());
    } catch {
      return false;
    }
  }

  private browserAllowed(): boolean {
    try {
      const store = this.win.sessionStorage;
      if (new URLSearchParams(this.win.location.search).get('bongeszo') === '1')
        store.setItem(ALLOW_BROWSER_KEY, '1');
      return store.getItem(ALLOW_BROWSER_KEY) === '1';
    } catch {
      return false;
    }
  }
}
