import { Container, Graphics } from 'pixi.js';
import { Unsubscribe } from '../../core/event-bus';
import { GameContext, GameModule, MODULE_FINISHED } from '../../core/game/game.types';
import { PeekFeedCoop } from '../../domain/peek/peek-feed.coop';
import {
  CoopAnimal,
  CoopAnimalKind,
  GESTURES,
  Gesture,
  PeekRevealerResult,
} from '../../domain/peek/peek.types';
import { AnimalFigure, createAnimal, createBush, createHand, createZzz } from '../shared/art';

const SWIPE_PX = 70;

export interface RevealerStart {
  readonly gesture: Gesture;
}

/**
 * Kukucs-Etetés, húg (bal oldal): ok–okozat. Koppintásra (később söprésre) a bokorból előbújik
 * egy állat, majd átsétál a báty oldalára. Nincs rossz mozdulat: ha épp úton van egy állat,
 * a bokor csak megrezzen.
 */
export class PeekRevealerGame implements GameModule<RevealerStart, PeekRevealerResult> {
  readonly id = 'peek-feed' as const;
  readonly skills = ['cause-effect', 'fine-motor'] as const;

  private ctx: GameContext | null = null;
  private gesture: Gesture = 'tap';
  private subs: Unsubscribe[] = [];
  private readonly root = new Container();
  private readonly bg = new Graphics();
  private readonly bush = createBush(340, 210);
  private readonly hand = createHand();
  private readonly zzz = createZzz();
  private readonly figures = new Map<CoopAnimalKind, AnimalFigure>();
  private walking: { animal: CoopAnimal; fig: AnimalFigure } | null = null;
  private swipeStart = new Map<number, number>();
  private wiggleUntil = 0;
  private wiggleStrength = 0;
  private firstRevealDone = false;
  private startedAt = 0;
  private startedIso = '';
  private size = '';

  constructor(private readonly coop: PeekFeedCoop) {}

  start(ctx: GameContext, start: RevealerStart): void {
    this.ctx = ctx;
    this.gesture = start.gesture;
    this.startedAt = ctx.clock.now();
    this.startedIso = new Date().toISOString();
    for (const kind of ['bunny', 'bear', 'hedgehog'] as const) {
      const f = createAnimal(kind);
      f.root.visible = false;
      this.figures.set(kind, f);
    }
    this.root.addChild(
      this.bg,
      ...[...this.figures.values()].map((f) => f.root),
      this.bush,
      this.zzz,
      this.hand,
    );
    this.zzz.visible = false;
    ctx.stage.addChild(this.root);

    this.subs.push(
      ctx.input.on('down', (e) => {
        if (!this.onBush(e.x, e.y)) return;
        if (this.gesture === 'tap') this.tryReveal();
        else this.swipeStart.set(e.pointerId, e.x);
      }),
      ctx.input.on('move', (e) => {
        const x0 = this.swipeStart.get(e.pointerId);
        if (x0 !== undefined && Math.abs(e.x - x0) > SWIPE_PX) {
          this.swipeStart.delete(e.pointerId);
          this.tryReveal();
        }
      }),
      ctx.input.on('up', (e) => this.swipeStart.delete(e.pointerId)),
      ctx.input.on('cancel', (e) => this.swipeStart.delete(e.pointerId)),
      this.coop.events.on('revealed', (a) => this.onRevealed(a)),
      this.coop.events.on('hint', () => this.wiggle(1600, 0.12)),
      this.coop.events.on('done', () =>
        ctx.events.emit(MODULE_FINISHED, { playerId: ctx.player.id }),
      ),
      ctx.onFrame((now) => this.frame(now)),
    );
  }

  pause(): void {
    this.swipeStart.clear();
  }

  resume(): void {
    /* a sáv a coopban dt-vel halad, szünetben áll */
  }

  stop(): PeekRevealerResult {
    this.subs.forEach((off) => off());
    this.subs = [];
    const ctx = this.ctx!;
    return {
      gameId: 'peek-feed',
      playerId: ctx.player.id,
      startedAt: this.startedIso,
      durationMs: Math.round(ctx.clock.now() - this.startedAt),
      level: GESTURES.indexOf(this.gesture),
      completed: this.coop.isDone,
      levelUp: false,
      reveals: this.coop.reveals,
      hints: this.coop.hints,
    };
  }

  private tryReveal(): void {
    if (!this.coop.reveal()) this.wiggle(300, 0.05);
  }

  private onRevealed(animal: CoopAnimal): void {
    this.firstRevealDone = true;
    this.hand.visible = false;
    const fig = this.figures.get(animal.kind)!;
    fig.setAwake(animal.stimulus === 'go');
    fig.root.visible = true;
    this.walking = { animal, fig };
    this.ctx!.sound.play('peek');
  }

  private frame(now: number): void {
    const b = this.ctx!.bounds;
    const key = `${b.x},${b.y},${b.width},${b.height}`;
    const groundY = b.y + b.height * 0.8;
    if (key !== this.size) {
      this.size = key;
      this.bg.clear().rect(b.x, b.y, b.width, b.height).fill(0xf7e6ea);
      this.bg.rect(b.x, groundY, b.width, b.y + b.height - groundY).fill(0xc7dba9);
      // A közös ösvény a sáv felé.
      this.bg.rect(b.x + b.width * 0.45, groundY + 20, b.width * 0.55, 26).fill(0xe3d3b5);
      this.bush.position.set(b.x + b.width * 0.4, groundY + 20);
    }

    const wiggle = now < this.wiggleUntil ? Math.sin(now / 45) * this.wiggleStrength : 0;
    this.bush.rotation = wiggle;

    // Utasítás szöveg helyett: a kéz a bokorra mutat (koppintás) vagy átsöpör rajta.
    if (!this.firstRevealDone) {
      this.hand.visible = true;
      const swipe = this.gesture === 'swipe' ? Math.sin(now / 400) * 80 : 0;
      this.hand.position.set(
        this.bush.x + 20 + swipe,
        this.bush.y - 140 + Math.abs(Math.sin(now / 300)) * 30,
      );
    }

    const w = this.walking;
    if (!w) return;
    const p = this.coop.current?.id === w.animal.id ? this.coop.laneProgress : 1;
    const rise = Math.min(p / 0.15, 1);
    const walk = Math.max(0, Math.min((p - 0.15) / 0.35, 1));
    const startX = this.bush.x;
    const endX = b.x + b.width + 90;
    w.fig.root.position.set(startX + (endX - startX) * walk, groundY + 200 - 200 * rise);
    w.fig.body.y = walk > 0 ? -Math.abs(Math.sin(now / 120)) * 10 : 0;
    this.zzz.visible = w.animal.stimulus === 'nogo' && p < 0.5;
    this.zzz.position.set(w.fig.root.x + 40, w.fig.root.y - 220);
    if (p >= 0.5) {
      w.fig.root.visible = false;
      this.walking = null;
    }
  }

  private onBush(x: number, y: number): boolean {
    // A 2 évesnek nagyvonalú célterület: a bokor körüli nagy kör.
    return Math.hypot(x - this.bush.x, y - (this.bush.y - 100)) < 210;
  }

  private wiggle(ms: number, strength: number): void {
    this.wiggleUntil = (this.ctx?.clock.now() ?? 0) + ms;
    this.wiggleStrength = strength;
  }
}
