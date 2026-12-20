import { Container, Graphics } from 'pixi.js';
import { Unsubscribe } from '../../core/event-bus';
import { GameContext, GameModule, SessionResult } from '../../core/game/game.types';

export interface TapGardenPalette {
  readonly background: number;
  readonly petals: readonly number[];
}

interface Flower {
  readonly g: Graphics;
  readonly bornAt: number;
}

const GROW_MS = 250;
const LIFE_MS = 2500;
const FADE_MS = 600;
const PETAL_R = 22; // a virág átmérője kb. 110 px, így bőven a 60 pt-os célméret felett van

const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

/**
 * Fejlesztői játszótér: koppintásra virág nő az ujj alatt, halk `tap` hanggal.
 * Ezen lehet iPaden kipróbálni a platformréteget: a két zónát, a többujjas érintést,
 * a hangot, a DPR-t, az átméretezést és a háttérbe kerüléskori szünetet.
 */
export class TapGardenGame implements GameModule<void> {
  readonly id = 'playground' as const;
  readonly skills = ['cause-effect'] as const;

  private ctx: GameContext | null = null;
  private readonly bg = new Graphics();
  private readonly layer = new Container();
  private flowers: Flower[] = [];
  private subs: Unsubscribe[] = [];
  private taps = 0;
  private startedAt = 0;
  private startedIso = '';
  private bgSize = '';

  constructor(private readonly palette: TapGardenPalette) {}

  start(ctx: GameContext): void {
    this.ctx = ctx;
    this.startedAt = ctx.clock.now();
    this.startedIso = new Date().toISOString();
    ctx.stage.addChild(this.bg, this.layer);
    this.subs.push(
      ctx.input.on('down', (e) => this.spawn(e.x, e.y)),
      ctx.onFrame((now) => this.frame(now)),
    );
  }

  pause(): void {
    /* az animáció a host FrameSchedulerén fut, az áll szünetben */
  }

  resume(): void {
    /* lásd pause() */
  }

  stop(): SessionResult {
    const ctx = this.ctx!;
    this.subs.forEach((off) => off());
    this.subs = [];
    return {
      gameId: this.id,
      playerId: ctx.player.id,
      startedAt: this.startedIso,
      durationMs: Math.round(ctx.clock.now() - this.startedAt),
      level: 0,
      completed: true,
      levelUp: false,
    };
  }

  get tapCount(): number {
    return this.taps;
  }

  private spawn(x: number, y: number): void {
    const ctx = this.ctx!;
    this.taps++;
    const petal = ctx.rng.pick(this.palette.petals);
    const g = new Graphics();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.circle(Math.cos(a) * PETAL_R, Math.sin(a) * PETAL_R, PETAL_R).fill(petal);
    }
    g.circle(0, 0, PETAL_R * 0.7).fill(0xf6d77a);
    g.position.set(x, y);
    g.scale.set(0);
    this.layer.addChild(g);
    this.flowers.push({ g, bornAt: ctx.clock.now() });
    ctx.sound.play('tap');
  }

  private frame(now: number): void {
    const b = this.ctx!.bounds;
    const size = `${b.x},${b.y},${b.width},${b.height}`;
    if (size !== this.bgSize) {
      this.bgSize = size;
      this.bg.clear().rect(b.x, b.y, b.width, b.height).fill(this.palette.background);
    }

    this.flowers = this.flowers.filter((f) => {
      const age = now - f.bornAt;
      f.g.scale.set(easeOutBack(Math.min(age / GROW_MS, 1)));
      f.g.alpha = age < LIFE_MS ? 1 : 1 - (age - LIFE_MS) / FADE_MS;
      if (f.g.alpha > 0) return true;
      f.g.destroy();
      return false;
    });
  }
}
