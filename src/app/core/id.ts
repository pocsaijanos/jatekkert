import { InjectionToken } from '@angular/core';

/**
 * UUID v4. A `crypto.randomUUID` csak secure contextben létezik. A LAN-on, HTTP-n futó
 * dev-szerveren (iPad → `http://<gép-ip>:4200`) nincs, ezért van `getRandomValues` fallback.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const ID_GENERATOR = new InjectionToken<() => string>('IdGenerator', {
  providedIn: 'root',
  factory: () => newId,
});
