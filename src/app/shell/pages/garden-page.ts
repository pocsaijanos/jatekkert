import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Application, Container } from 'pixi.js';
import { InputSurface } from '../../core/input/input-surface';
import { SOUND_SERVICE } from '../../core/sound/sound.service';
import { RotateHint } from '../../core/ui/rotate-hint';
import { GardenScene } from '../../games/garden/garden.scene';
import { WorldService } from '../../services/world.service';

/**
 * Közös kert és záró rituálé. A Pixi-jelenet csak a WorldService-en át ír: a lerakás és az
 * áthelyezés is a szolgáltatás sorosított műveletei. Hazafelé gomb mindig van; a lerakatlan
 * jutalom a kosárban vár a következő látogatásig.
 */
@Component({
  selector: 'app-garden-page',
  imports: [RotateHint],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #surface class="surface"></div>
    <app-rotate-hint />
    <button type="button" class="home" aria-label="Haza" (click)="home()">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path
          d="M8 30 L32 10 L56 30"
          fill="none"
          stroke="#3d4a3a"
          stroke-width="5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <rect
          x="16"
          y="28"
          width="32"
          height="26"
          rx="4"
          fill="#f3e3c3"
          stroke="#3d4a3a"
          stroke-width="4"
        />
        <rect x="28" y="38" width="9" height="16" rx="2" fill="#c0574c" />
      </svg>
    </button>
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      height: 100dvh;
      overflow: hidden;
    }
    .surface {
      position: absolute;
      inset: 0;
      touch-action: none;
    }
    .home {
      position: absolute;
      top: 16px;
      left: 16px;
      width: 88px;
      height: 88px;
      border: 0;
      border-radius: 28px;
      background: rgb(255 255 255 / 0.85);
      padding: 12px;
    }
  `,
})
export class GardenPage {
  private readonly surfaceEl = viewChild.required<ElementRef<HTMLElement>>('surface');
  private readonly world = inject(WorldService);
  private readonly sound = inject(SOUND_SERVICE);
  private readonly router = inject(Router);
  private app: Application | null = null;
  private input: InputSurface | null = null;
  private scene: GardenScene | null = null;
  private destroyed = false;

  constructor() {
    afterNextRender(() => void this.init());
    // Csak eseményre (mentett állapotváltozás) rajzol újra, képkockánként nem.
    effect(() => {
      const state = this.world.state();
      this.scene?.render(state);
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.scene?.destroy();
      this.input?.destroy();
      this.app?.destroy(true, { children: true });
    });
  }

  protected home(): void {
    this.sound.play('tap');
    void this.router.navigateByUrl('/otthon');
  }

  private async init(): Promise<void> {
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
    const input = (this.input = new InputSurface(host));
    const root = new Container();
    app.stage.addChild(root);
    const scene = (this.scene = new GardenScene(root, input.zone('full'), this.sound, {
      place: async (id, zone, x, y) => {
        const unlocked = await this.world.place(id, zone, x, y);
        return { state: this.world.state(), unlocked };
      },
      move: (id, x, y) => this.world.move(id, x, y),
    }));
    const relayout = () => {
      input.setLayout('full', app.screen.width, app.screen.height);
      scene.resize(app.screen.width, app.screen.height);
    };
    relayout();
    app.renderer.on('resize', relayout);
    scene.render(this.world.state(), false);
    app.ticker.add(() => scene.update(performance.now()));
  }
}
