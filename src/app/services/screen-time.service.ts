import { DOCUMENT, DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { PerformanceClock } from '../core/clock';
import { SESSION_REPOSITORY } from '../data/tokens';
import { SessionTimer, playedMinutes, startOfLocalDay } from '../domain/parent/session-timer';
import { SettingsService } from './settings.service';

const REFRESH_MS = 5000;

/**
 * Egy alkalom ideje a lemenő naphoz. A nap állása 5 másodpercenként frissül (nem képkockánként),
 * háttérben a mérés áll. A lejárt idő csak a következő játékválasztáskor számít.
 */
@Injectable({ providedIn: 'root' })
export class ScreenTimeService {
  private readonly settings = inject(SettingsService);
  private readonly sessions = inject(SESSION_REPOSITORY);
  private readonly timer = new SessionTimer(new PerformanceClock());
  private readonly tick = signal(0);

  /** 0 = fent a nap, 1 = lement. */
  readonly progress = computed(() => {
    this.tick();
    return this.timer.progress(this.settings.settings().sessionLimitMin);
  });
  readonly over = computed(() => this.progress() >= 1);

  constructor() {
    const doc = inject(DOCUMENT);
    const onVisibility = () => {
      if (doc.visibilityState === 'hidden') this.timer.hide();
      else this.timer.show();
      this.refresh();
    };
    doc.addEventListener('visibilitychange', onVisibility);
    const id = setInterval(() => this.refresh(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(id);
      doc.removeEventListener('visibilitychange', onVisibility);
    });
  }

  /** Új alkalom („Kezdjük!”). */
  begin(): void {
    this.timer.begin();
    this.refresh();
  }

  /** Ha hosszú szünet után tért vissza a gyerek, ez új alkalmat indít. */
  ensureStarted(): void {
    if (!this.timer.started) this.begin();
  }

  async todayMinutes(now = new Date()): Promise<number> {
    return playedMinutes(await this.sessions.since(startOfLocalDay(now)));
  }

  private refresh(): void {
    this.tick.update((n) => n + 1);
  }
}
