import { Container, Graphics } from 'pixi.js';
import { Rect } from '../../core/input/pointer-router';
import { StatuePhase, StatueTrialView } from '../../domain/statue/statue.machine';
import { FeedbackKind, TrialStep } from '../../domain/statue/trial-runner';
import {
  AnimalFigure,
  createAnimal,
  createBush,
  createButterfly,
  createCarrot,
  createHand,
  createSparkle,
  createZzz,
} from '../shared/art';

const SHOW_MS = 200;
const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

interface Tween {
  readonly start: number;
  readonly ms: number;
  readonly fn: (t: number) => void;
  readonly done?: () => void;
}

/**
 * A Szobor rajzolása. Nem tud a szabályokról: a gép eseményeiből (trial, step, feedback, phase)
 * dolgozik. A találatvizsgálat (`hitTarget`) itt van, mert a geometria a jelenetben él.
 */
export class StatueScene {
  readonly root = new Container();
  private readonly sky = new Graphics();
  private readonly animalLayer = new Container();
  private readonly ground = new Graphics();
  private readonly bushLayer = new Container();
  private readonly fxLayer = new Container();
  private readonly bushes: Graphics[] = [];
  private readonly bunny = createAnimal('bunny');
  private readonly bear = createAnimal('bear');
  private readonly butterfly = createButterfly();
  private readonly hand = createHand();
  private readonly zzz = createZzz();
  private tweens: Tween[] = [];
  private active: { view: StatueTrialView; fig: AnimalFigure | null } | null = null;
  private now = 0;
  private size = '';
  private groundY = 0;

  constructor(
    private readonly bushCount: number,
    private readonly getBounds: () => Rect,
  ) {
    this.root.addChild(this.sky, this.animalLayer, this.ground, this.bushLayer, this.fxLayer);
    this.animalLayer.addChild(this.bunny.root, this.bear.root);
    this.fxLayer.addChild(this.butterfly, this.zzz, this.hand);
    for (let i = 0; i < bushCount; i++) {
      const b = createBush();
      this.bushes.push(b);
      this.bushLayer.addChild(b);
    }
    this.hideAll();
  }

  update(now: number): void {
    this.now = now;
    this.layout();
    this.tweens = this.tweens.filter((tw) => {
      const t = (now - tw.start) / tw.ms;
      tw.fn(Math.min(t, 1));
      if (t < 1) return true;
      tw.done?.();
      return false;
    });
    // Alvó állat: a zzz lebeg.
    if (this.zzz.visible) this.zzz.alpha = 0.6 + 0.4 * Math.sin(now / 300);
    if (this.butterfly.visible) this.butterfly.scale.x = 0.7 + 0.3 * Math.abs(Math.sin(now / 90));
  }

  /** Új próba: az állat a bokor mögött vár. Go = ébren (éhes), no-go = alszik. A B szabálynál fordítva. */
  trial(view: StatueTrialView): void {
    this.hideAll();
    const hungry = view.stimulus === 'go';
    if (view.stimulus === 'distractor') {
      this.active = { view, fig: null };
      return;
    }
    // A: a nyuszi éhes, a maci alszik. B: a maci éhes, a nyuszi alszik.
    const hungryIsBunny = view.ruleSet === 'A';
    const fig = hungry === hungryIsBunny ? this.bunny : this.bear;
    fig.setAwake(hungry);
    fig.body.scale.set(1);
    fig.body.rotation = 0;
    this.active = { view, fig };
  }

  step(step: TrialStep): void {
    const a = this.active;
    if (!a) return;
    const bush = this.bushes[a.view.bush]!;
    if (step === 'emerging') {
      if (a.fig) {
        a.fig.root.visible = true;
        a.fig.root.x = bush.x;
        this.tween(
          SHOW_MS,
          (t) => (a.fig!.root.y = this.hiddenY() + (this.shownY() - this.hiddenY()) * ease(t)),
        );
        if (a.view.stimulus === 'nogo') this.showZzz(bush.x + 40, this.shownY() - 210);
      } else {
        this.butterfly.visible = true;
        this.butterfly.position.set(bush.x, this.groundY - 220);
        this.tween(SHOW_MS, (t) => (this.butterfly.alpha = t));
      }
    } else if (step === 'hiding') {
      this.zzz.visible = false;
      if (a.fig) {
        const fig = a.fig;
        const from = fig.root.y;
        this.tween(
          SHOW_MS,
          (t) => (fig.root.y = from + (this.hiddenY() - from) * ease(t)),
          () => (fig.root.visible = false),
        );
      } else {
        this.tween(
          SHOW_MS,
          (t) => (this.butterfly.alpha = 1 - t),
          () => (this.butterfly.visible = false),
        );
      }
    } else if (step === 'idle') {
      this.active = null;
    }
  }

  feedback(kind: FeedbackKind): void {
    const a = this.active;
    if (!a) return;
    const fig = a.fig;
    if (kind === 'feed' && fig) {
      const carrot = createCarrot();
      carrot.position.set(fig.root.x + 10, fig.root.y - 80);
      this.fxLayer.addChild(carrot);
      this.tween(
        500,
        (t) => {
          carrot.scale.set(1 - t * 0.6);
          fig.body.y = -Math.sin(t * Math.PI) * 30;
        },
        () => carrot.destroy(),
      );
      this.burst(fig.root.x, fig.root.y - 150);
    } else if (kind === 'stretch' && fig) {
      // Nyújtózik és visszaalszik: vicces, nem „rossz”.
      this.tween(650, (t) => {
        fig.body.scale.y = 1 + 0.16 * Math.sin(t * Math.PI);
        fig.body.rotation = 0.08 * Math.sin(t * Math.PI * 2);
      });
    } else if (kind === 'calm' && fig) {
      fig.setAwake(false);
      this.tween(600, (t) => (fig.body.scale.x = 1 + 0.04 * Math.sin(t * Math.PI)));
    } else if (kind === 'flutter') {
      const from = { x: this.butterfly.x, y: this.butterfly.y };
      this.tween(600, (t) => this.butterfly.position.set(from.x + t * 160, from.y - t * 200));
    }
  }

  /** Fázis-animációk: bemutató (mutató kéz), szabálycsere, figyelem, lezárás. */
  phase(phase: StatuePhase): void {
    this.hand.visible = false;
    if (phase === 'intro') this.playIntro();
    else if (phase === 'ruleSwitch') this.playRuleSwitch();
    else if (phase === 'attention') this.playAttention();
    else if (phase === 'outro') this.playOutro();
  }

  /** Igaz, ha a koppintás az aktuális állatot (vagy pillangót) érte. */
  hitTarget(x: number, y: number): boolean {
    const a = this.active;
    if (!a) return false;
    if (!a.fig) return Math.hypot(x - this.butterfly.x, y - this.butterfly.y) < 90;
    const { hit, root } = a.fig;
    return Math.hypot(x - (root.x + hit.x), y - (root.y + hit.y)) < hit.r;
  }

  /** Szünetnél: minden figura elbújik, a gép a próbát újraindítja. */
  reset(): void {
    this.tweens = [];
    this.hideAll();
    this.active = null;
  }

  private playIntro(): void {
    const first = this.bushes[0]!;
    const last = this.bushes[this.bushes.length - 1]!;
    // 1) Éhes nyuszi előbújik, a kéz megeteti.
    this.bunny.setAwake(true);
    this.bunny.root.visible = true;
    this.bunny.root.x = first.x;
    this.tween(
      300,
      (t) => (this.bunny.root.y = this.hiddenY() + (this.shownY() - this.hiddenY()) * ease(t)),
    );
    this.moveHand(first.x + 150, this.groundY + 60, first.x, this.shownY() - 100, 400, 1200, () => {
      this.active = {
        view: { index: -1, practice: true, stimulus: 'go', ruleSet: 'A', bush: 0 },
        fig: this.bunny,
      };
      this.feedback('feed');
    });
    // 2) Alvó maci: a kéz odamegy, de nem koppint, visszahúzódik.
    this.later(2600, () => {
      this.bunny.root.visible = false;
      this.bear.setAwake(false);
      this.bear.root.visible = true;
      this.bear.root.x = last.x;
      this.bear.root.y = this.shownY();
      this.showZzz(last.x + 40, this.shownY() - 210);
      this.moveHand(
        last.x + 150,
        this.groundY + 60,
        last.x + 70,
        this.shownY() - 60,
        3000,
        900,
        () => {
          this.tween(500, (t) => (this.hand.x = last.x + 70 + t * 120));
        },
      );
    });
    this.later(5600, () => this.hideAll());
  }

  private playRuleSwitch(): void {
    const b = this.getBounds();
    const cx = b.x + b.width / 2;
    this.bunny.root.visible = this.bear.root.visible = true;
    this.bunny.root.position.set(cx - 130, this.shownY());
    this.bear.root.position.set(cx + 130, this.shownY());
    this.bunny.setAwake(true);
    this.bear.setAwake(false);
    this.showZzz(cx + 170, this.shownY() - 210);
    // Hoppá: a maci felébred és éhes lesz, a nyuszi elalszik.
    this.later(1500, () => {
      this.bear.setAwake(true);
      this.bunny.setAwake(false);
      this.showZzz(cx - 90, this.shownY() - 210);
      this.tween(500, (t) => (this.bear.body.y = -Math.sin(t * Math.PI) * 30));
    });
    this.later(2600, () =>
      this.moveHand(cx + 300, this.groundY + 60, cx + 130, this.shownY() - 100, 0, 900, () =>
        this.feedbackBear(),
      ),
    );
    this.later(4300, () => this.hideAll());
  }

  private feedbackBear(): void {
    this.active = {
      view: { index: -1, practice: true, stimulus: 'go', ruleSet: 'B', bush: 0 },
      fig: this.bear,
    };
    this.feedback('feed');
  }

  private playAttention(): void {
    const b = this.getBounds();
    this.bunny.setAwake(true);
    this.bunny.root.visible = true;
    this.bunny.root.position.set(b.x + b.width / 2, this.shownY());
    this.tween(1600, (t) => (this.bunny.body.rotation = 0.15 * Math.sin(t * Math.PI * 6)));
  }

  private playOutro(): void {
    this.bushes.forEach((bush, i) =>
      this.tween(1200, (t) => (bush.rotation = 0.06 * Math.sin(t * Math.PI * 4 + i))),
    );
    const b = this.getBounds();
    this.burst(b.x + b.width / 2, this.groundY - 260);
  }

  private moveHand(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    delay: number,
    ms: number,
    done?: () => void,
  ): void {
    this.later(delay, () => {
      this.hand.visible = true;
      this.tween(
        ms,
        (t) => this.hand.position.set(x0 + (x1 - x0) * ease(t), y0 + (y1 - y0) * ease(t)),
        done,
      );
    });
  }

  private burst(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const s = createSparkle();
      const a = (i / 6) * Math.PI * 2;
      this.fxLayer.addChild(s);
      this.tween(
        600,
        (t) => {
          s.position.set(x + Math.cos(a) * 80 * t, y + Math.sin(a) * 80 * t);
          s.alpha = 1 - t;
        },
        () => s.destroy(),
      );
    }
  }

  private showZzz(x: number, y: number): void {
    this.zzz.visible = true;
    this.zzz.position.set(x, y);
  }

  private hideAll(): void {
    for (const f of [this.bunny, this.bear]) {
      f.root.visible = false;
      f.root.y = this.hiddenY();
      f.body.y = 0;
    }
    this.butterfly.visible = false;
    this.zzz.visible = false;
    this.hand.visible = false;
  }

  private later(ms: number, fn: () => void): void {
    this.tween(ms, () => undefined, fn);
  }

  private tween(ms: number, fn: (t: number) => void, done?: () => void): void {
    this.tweens.push({ start: this.now, ms: Math.max(ms, 1), fn, done });
  }

  private shownY(): number {
    return this.groundY - 30;
  }

  private hiddenY(): number {
    return this.groundY + 240;
  }

  private layout(): void {
    const b = this.getBounds();
    const key = `${b.x},${b.y},${b.width},${b.height}`;
    if (key === this.size) return;
    this.size = key;
    this.groundY = b.y + b.height * 0.8;
    this.sky.clear().rect(b.x, b.y, b.width, b.height).fill(0xdcebf2);
    this.ground
      .clear()
      .rect(b.x, this.groundY, b.width, b.y + b.height - this.groundY)
      .fill(0xb9d39f);
    const gap = b.width / this.bushCount;
    const scale = Math.min(1, gap / 230);
    this.bushes.forEach((bush, i) => {
      bush.position.set(b.x + gap * (i + 0.5), this.groundY + 10);
      bush.scale.set(scale);
    });
  }
}
