import { Container, Graphics } from 'pixi.js';
import { BUSH } from '../../art/figures';
import { Rect } from '../../core/input/pointer-router';
import { OUTRO_MS, StatuePhase, StatueTrialView } from '../../domain/statue/statue.machine';
import { FeedbackKind, TrialStep } from '../../domain/statue/trial-runner';
import { Animal, createAnimal, createButterfly, paper } from '../shared/paper';
import { PaperScene } from '../shared/paper-scene';
import { easeOut } from '../shared/tweener';

const SHOW_MS = 200;
const BUTTERFLY_HIT_R = 95;

/**
 * A Szobor rajza. A gép eseményeiből (trial, step, feedback, phase) dolgozik. A találatvizsgálat
 * (`hitTarget`) itt van, mert a geometria a jelenetben él.
 */
export class StatueScene extends PaperScene {
  private readonly animals = new Container();
  /** Próba közben a bokrok alja alatt nem látszik állat (ott bújik el). */
  private readonly groundMask = new Graphics();
  private readonly bushLayer = new Container();
  private readonly bushes: Container[];
  private readonly bunny = createAnimal('bunny');
  private readonly bear = createAnimal('bear');
  private readonly hedgehog = createAnimal('hedgehog');
  private readonly butterfly = createButterfly();
  /** Az állatok és a bokrok mérete: kevesebb bokornál nagyobbak. */
  private size = 1;
  /** Az éppen éhes állat: szabálycsere után a maci. */
  private hungry: Animal = this.bunny;
  private active: { readonly view: StatueTrialView; readonly animal: Animal | null } | null = null;

  constructor(bushCount: number, readBounds: () => Rect) {
    super(readBounds);
    this.bushes = Array.from({ length: bushCount }, () => paper(BUSH));
    this.animals.addChild(this.bunny.root, this.bear.root, this.hedgehog.root);
    this.bushLayer.addChild(...this.bushes);
    this.root.addChildAt(this.animals, 1);
    this.root.addChildAt(this.bushLayer, 2);
    this.root.addChild(this.groundMask);
    this.fx.addChildAt(this.butterfly.root, 0);
    this.hideAll();
  }

  /** Új próba: az állat a bokor mögött vár. Az A szabálynál a nyuszi éhes, a B-nél a maci. */
  trial(view: StatueTrialView): void {
    this.hideAll();
    this.hungry = view.ruleSet === 'A' ? this.bunny : this.bear;
    if (view.stimulus === 'distractor') {
      this.active = { view, animal: null };
      return;
    }
    const awake = view.stimulus === 'go';
    const animal = awake === (view.ruleSet === 'A') ? this.bunny : this.bear;
    animal.setAwake(awake);
    this.active = { view, animal };
  }

  step(step: TrialStep): void {
    const a = this.active;
    if (!a) return;
    if (step === 'emerging') this.emerge(a.view, a.animal);
    else if (step === 'hiding') this.hide(a.animal);
    else if (step === 'idle') this.active = null;
  }

  feedback(kind: FeedbackKind): void {
    const animal = this.active?.animal;
    if (kind === 'flutter') {
      const { x, y } = this.butterfly.root;
      this.tweens.run(600, (t) => this.butterfly.root.position.set(x + t * 160, y - t * 200));
    }
    if (!animal) return;
    if (kind === 'feed') this.feedAnimal(animal);
    else if (kind === 'stretch') this.stretchAnimal(animal);
    else if (kind === 'calm') this.breatheAnimal(animal);
  }

  phase(phase: StatuePhase): void {
    if (phase === 'intro') this.playIntro();
    else if (phase === 'ruleSwitch') this.playRuleSwitch();
    else if (phase === 'attention') this.playAttention();
    else if (phase === 'outro') {
      this.hideAll();
      this.animalsInFront(true);
      this.dance([this.bunny, this.hedgehog, this.bear], OUTRO_MS);
    } else this.hideAll();
  }

  hitTarget(x: number, y: number): boolean {
    const a = this.active;
    if (!a) return false;
    if (a.animal) return a.animal.contains(x, y);
    const b = this.butterfly.root;
    return Math.hypot(x - b.x, y - b.y) < BUTTERFLY_HIT_R;
  }

  /** Megszakított próba: az állat eltűnik, a gép a próbát újraindítja. */
  reset(): void {
    this.tweens.clear();
    this.hideAll();
    this.active = null;
  }

  protected onLayout(): void {
    const gap = this.bounds.width / this.bushes.length;
    this.size = Math.min(1.5, gap / 235);
    const { x, y, width } = this.bounds;
    this.groundMask
      .clear()
      .rect(x, y, width, this.ground + 12 - y)
      .fill(0xffffff);
    for (const a of [this.bunny, this.bear, this.hedgehog]) a.root.scale.set(this.size);
    this.bushes.forEach((bush, i) => {
      bush.position.set(this.bounds.x + gap * (i + 0.5), this.ground + 18);
      bush.scale.set(this.size);
    });
  }

  protected override onUpdate(now: number): void {
    if (this.butterfly.root.visible) this.butterfly.flap(now);
  }

  private emerge(view: StatueTrialView, animal: Animal | null): void {
    const x = this.bushes[view.bush]!.x;
    if (!animal) {
      const b = this.butterfly.root;
      b.visible = true;
      b.alpha = 0;
      b.position.set(x, this.ground - 210 * this.size);
      b.scale.set(this.size);
      this.tweens.run(SHOW_MS, (t) => (b.alpha = t));
      return;
    }
    this.popUp(animal, x, SHOW_MS, view.stimulus === 'nogo');
  }

  private hide(animal: Animal | null): void {
    this.zzz.visible = false;
    if (!animal) {
      const b = this.butterfly.root;
      this.tweens.run(
        SHOW_MS,
        (t) => (b.alpha = 1 - t),
        () => (b.visible = false),
      );
      return;
    }
    const from = animal.root.y;
    this.tweens.run(
      SHOW_MS,
      (t) => (animal.root.y = from + (this.hiddenY - from) * easeOut(t)),
      () => (animal.root.visible = false),
    );
  }

  private popUp(animal: Animal, x: number, ms = SHOW_MS, asleep = false): void {
    animal.root.visible = true;
    animal.root.position.set(x, this.hiddenY);
    this.tweens.run(ms, (t) => {
      animal.root.y = this.hiddenY + (this.shownY - this.hiddenY) * easeOut(t);
      if (asleep) this.showZzz(animal);
    });
  }

  /** Bemutató szöveg nélkül: az éhes nyuszit a kéz megeteti, az alvó macihoz odamegy, de nem nyúl. */
  private playIntro(): void {
    this.hideAll();
    const first = this.bushes[0]!.x;
    const last = this.bushes.at(-1)!.x;
    this.popUp(this.bunny, first, 300);
    this.tweens.after(400, () =>
      this.moveHand(
        first + 170,
        this.ground + 60,
        first + 10,
        this.shownY - 95 * this.size,
        1200,
        () => this.feedAnimal(this.bunny),
      ),
    );
    this.tweens.after(2600, () => {
      this.hideAll();
      this.bear.setAwake(false);
      this.popUp(this.bear, last, 300, true);
    });
    this.tweens.after(3300, () =>
      this.moveHand(
        last + 170,
        this.ground + 60,
        last + 70 * this.size,
        this.shownY - 50 * this.size,
        900,
        () => {
          const x = this.hand.x;
          this.tweens.run(500, (t) => (this.hand.x = x + t * 110));
          this.breatheAnimal(this.bear);
        },
      ),
    );
    this.tweens.after(5600, () => this.hideAll());
  }

  /** Szabálycsere: a maci felébred és éhes lesz, a nyuszi elalszik. */
  private playRuleSwitch(): void {
    this.hideAll();
    this.animalsInFront(true);
    const cx = this.bounds.x + this.bounds.width / 2;
    const y = this.frontY;
    for (const [animal, dx] of [
      [this.bunny, -110 * this.size],
      [this.bear, 110 * this.size],
    ] as const) {
      animal.root.visible = true;
      animal.root.position.set(cx + dx, y);
    }
    this.bear.setAwake(false);
    this.showZzz(this.bear);
    this.tweens.after(1500, () => {
      this.bear.setAwake(true);
      this.bunny.setAwake(false);
      this.showZzz(this.bunny);
      this.tweens.run(500, (t) => (this.bear.body.y = -Math.sin(t * Math.PI) * 30));
    });
    this.tweens.after(2600, () =>
      this.moveHand(cx + 330, y + 40, cx + 120 * this.size, y - 95 * this.size, 900, () =>
        this.feedAnimal(this.bear),
      ),
    );
    this.tweens.after(4300, () => this.hideAll());
  }

  /** Megszólítás néhány kihagyás után: az éhes állat középen integet. */
  private playAttention(): void {
    this.hideAll();
    this.animalsInFront(true);
    const { root, body } = this.hungry;
    root.visible = true;
    root.position.set(this.bounds.x + this.bounds.width / 2, this.frontY);
    this.tweens.run(1600, (t) => (body.rotation = 0.15 * Math.sin(t * Math.PI * 6)));
  }

  private moveHand(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    ms: number,
    done: () => void,
  ): void {
    this.hand.visible = true;
    this.hand.position.set(x0, y0);
    this.tweens.run(
      ms,
      (t) => this.hand.position.set(x0 + (x1 - x0) * easeOut(t), y0 + (y1 - y0) * easeOut(t)),
      done,
    );
  }

  /** Próba közben az állatok a bokrok mögött bújnak elő, a jelenetekben elöl állnak. */
  private animalsInFront(front: boolean): void {
    this.root.setChildIndex(this.animals, front ? 2 : 1);
    this.animals.mask = front ? null : this.groundMask;
    this.groundMask.visible = !front;
  }

  private hideAll(): void {
    this.animalsInFront(false);
    for (const a of [this.bunny, this.bear, this.hedgehog]) a.reset();
    this.butterfly.root.visible = this.zzz.visible = this.hand.visible = false;
  }

  private get shownY(): number {
    return this.ground + 18 - 52 * this.size;
  }

  private get hiddenY(): number {
    return this.ground + 250 * this.size;
  }
}
