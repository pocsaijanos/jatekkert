import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Application, Container, Graphics } from 'pixi.js';
import { PerformanceClock } from '../clock';
import { InputSurface } from '../input/input-surface';
import { InputLayout, InputZoneId } from '../input/pointer-router';
import { SeededRng } from '../rng';
import { SOUND_SERVICE } from '../sound/sound.service';
import { RotateHint } from '../ui/rotate-hint';
import { FrameScheduler } from './frame-scheduler';
import { GameResult } from '../../domain/results';
import { GameContext, GameModule } from './game.types';

const ZONES: Record<number, { layout: InputLayout; ids: InputZoneId[] }> = {
  1: { layout: 'full', ids: ['full'] },
  2: { layout: 'split', ids: ['left', 'right'] }, // bal: húg, jobb: báty
};

/**
 * Pixi-vásznat ad egy vagy két játékmodulnak. Egy modul a teljes felületet kapja,
 * kettő a bal és a jobb felet. A `games` inputot csak induláskor olvassa: játékot
 * váltani a komponens újralétrehozásával lehet (`@if` vagy route).
 *
 * Zoneless: a Pixi tickere nem indít change detectiont. Signal csak eseményre változik (szünet).
 */
@Component({
  selector: 'app-game-host',
  imports: [RotateHint],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #surface class="surface"></div>
    <app-rotate-hint />
    @if (paused()) {
      <div class="paused">
        <button class="resume" type="button" aria-label="Folytatás" (click)="resume()">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="48" fill="var(--jk-cream)" />
            <path
              d="M40 32 L68 50 L40 68 Z"
              fill="var(--jk-action)"
              stroke="var(--jk-action)"
              stroke-width="8"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <button class="quit" type="button" aria-label="Vissza a játékokhoz" (click)="quit.emit()">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="48" fill="var(--jk-cream)" />
            <path d="M22 50 L50 26 L78 50 V76 H22 Z" fill="var(--jk-action)" />
            <rect x="43" y="56" width="14" height="20" fill="var(--jk-cream)" />
          </svg>
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
    }
    .surface {
      position: absolute;
      inset: 0;
      touch-action: none;
    }
    .paused {
      position: absolute;
      inset: 0;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 24px;
      background: rgb(23 64 77 / 0.7);
    }
    button {
      padding: 0;
      border: 0;
      background: none;
    }
    .resume {
      width: 170px;
      height: 170px;
    }
    .quit {
      width: 88px;
      height: 88px;
    }
  `,
})
export class GameHost {
  readonly games = input.required<readonly GameModule[]>();
  /** Minden modul végzett: az eredmények szerepenként (a modulok sorrendjében). */
  readonly finished = output<GameResult[]>();
  /** Kilépés a szünet-képernyőről: a kör eredmény nélkül véget ér. */
  readonly quit = output<void>();

  protected readonly paused = signal(false);

  private readonly surfaceEl = viewChild.required<ElementRef<HTMLDivElement>>('surface');
  private readonly sound = inject(SOUND_SERVICE);
  private readonly doc = inject(DOCUMENT);
  private readonly scheduler = new FrameScheduler();
  private readonly clock = new PerformanceClock();
  private app: Application | null = null;
  private surface: InputSurface | null = null;
  private running: readonly GameModule[] = [];
  private destroyed = false;

  constructor() {
    afterNextRender(() => void this.init());

    const ac = new AbortController();
    this.doc.addEventListener('visibilitychange', () => this.doc.hidden && this.pause(), {
      signal: ac.signal,
    });
    inject(DestroyRef).onDestroy(() => {
      ac.abort();
      this.teardown();
    });
  }

  /** Szünet: háttérbe kerüléskor automatikus. Folytatás csak a gyerek koppintására. */
  pause(): void {
    if (this.paused() || this.running.length === 0) return;
    this.scheduler.pause();
    this.app?.ticker.stop();
    for (const g of this.running) g.pause();
    this.paused.set(true);
  }

  resume(): void {
    if (!this.paused()) return;
    this.app?.ticker.start();
    this.scheduler.resume();
    for (const g of this.running) g.resume();
    this.paused.set(false);
  }

  /** Leállítja a modulokat, és visszaadja az eredményeiket (közös játéknál szerepenként). */
  stop(): GameResult[] {
    const results = this.running.map((g) => g.stop());
    this.running = [];
    this.scheduler.clear();
    return results;
  }

  private async init(): Promise<void> {
    const games = untracked(this.games);
    const zones = ZONES[games.length];
    if (!zones)
      throw new Error(`GameHost: 1 vagy 2 játék futhat egyszerre, kapott: ${games.length}`);

    const host = this.surfaceEl().nativeElement;
    const app = new Application();
    await app.init({
      resizeTo: host,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      antialias: true,
      backgroundAlpha: 0,
      preference: 'webgl',
    });
    if (this.destroyed) {
      app.destroy(true, { children: true });
      return;
    }
    this.app = app;
    host.appendChild(app.canvas);

    const surface = (this.surface = new InputSurface(host));
    // Minden modul a saját zónájára vágva rajzol: ami kilóg (pl. átsétáló állat), nem lóg át a másik oldalra.
    const masks: { mask: Graphics; zone: InputZoneId }[] = [];
    const relayout = () => {
      surface.setLayout(zones.layout, app.screen.width, app.screen.height);
      for (const m of masks) {
        const b = surface.zone(m.zone).bounds;
        m.mask.clear().rect(b.x, b.y, b.width, b.height).fill(0xffffff);
      }
    };
    relayout();
    app.renderer.on('resize', relayout);
    app.ticker.add(() => this.scheduler.tick(this.clock.now()));

    this.running = games;
    const done = new Set<GameModule>();
    const finish = (g: GameModule) => {
      done.add(g);
      // Egy esemény-kör végén zárunk, hogy a modul még befejezhesse a saját eseménykezelését.
      if (done.size >= games.length)
        queueMicrotask(() => this.running.length && this.finished.emit(this.stop()));
    };
    games.forEach((g, i) => {
      const stage = new Container();
      const mask = new Graphics();
      stage.mask = mask;
      app.stage.addChild(stage, mask);
      const zone = surface.zone(zones.ids[i]!);
      masks.push({ mask, zone: zones.ids[i]! });
      const b = zone.bounds;
      mask.rect(b.x, b.y, b.width, b.height).fill(0xffffff);
      const scheduler = this.scheduler;
      const ctx: GameContext = {
        stage,
        get bounds() {
          return zone.bounds;
        },
        sound: this.sound,
        clock: this.clock,
        input: zone,
        rng: new SeededRng(),
        onFrame: (cb) => scheduler.add(cb),
        finish: () => finish(g),
      };
      g.start(ctx);
    });
  }

  private teardown(): void {
    this.destroyed = true;
    if (this.running.length) this.stop(); // eredmény nélkül: navigáláskor a hívó dönt a mentésről
    this.surface?.destroy();
    this.app?.destroy(true, { children: true });
    this.app = null;
  }
}
