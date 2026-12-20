import type { Clock } from '../../core/clock';
import { EventBus } from '../../core/event-bus';
import type { Rng } from '../../core/rng';
import { statueMetrics } from './statue.metrics';
import { StatueTrialPlan, bushCountFor, generateStatueTrials, isiFor } from './statue.sequence';
import { StatueLevel, StatueResult, StatueTrial } from './statue.types';
import { FeedbackKind, TrialRunner, TrialStep } from './trial-runner';

export type StatuePhase =
  | 'intro'
  | 'practice'
  | 'trials'
  | 'ruleSwitch'
  | 'switchPractice'
  | 'attention'
  | 'outro'
  | 'done';

export interface StatueTrialView {
  readonly index: number;
  readonly practice: boolean;
  readonly stimulus: StatueTrialPlan['stimulus'];
  readonly ruleSet: 'A' | 'B';
  readonly bush: number;
}

export type StatueEvents = {
  phase: { phase: StatuePhase };
  trial: StatueTrialView;
  step: { step: TrialStep };
  feedback: { kind: FeedbackKind; bush: number };
  /** Üres bokorra / mellé koppintás: semmi nem történik, csak naplózzuk. */
  emptyTap: { t: number };
};

export interface StatueMachineOptions {
  /** Első alkalom vagy hosszabb szünet után: bemutató + 4 gyakorló próba. */
  readonly showIntro: boolean;
  readonly trialCount?: number;
  readonly introMs?: number;
  readonly ruleSwitchMs?: number;
  readonly outroMs?: number;
}

export const INTRO_MS = 6000;
export const RULE_SWITCH_MS = 4500;
export const OUTRO_MS = 2500;
/** Ennyi egymást követő kihagyott go után a figura megszólítja a gyereket (nem hiba). */
export const ATTENTION_AFTER_MISSES = 3;
const PRACTICE: readonly StatueTrialPlan['stimulus'][] = ['go', 'go', 'nogo', 'go'];
const SWITCH_PRACTICE: readonly StatueTrialPlan['stimulus'][] = ['go', 'nogo'];

/**
 * A Szobor állapotgépe:
 * Intro → Practice → Trials ⇄ Attention → [RuleSwitch → SwitchPractice → Trials] → Outro → Done
 * Egy próba: ISI → Emerging → Visible → (Feedback) → Hiding.
 * A Clockot és az Rng-t kívülről kapja, a `tick(dt)` hajtja, így fake clockkal determinisztikusan tesztelhető.
 */
export class StatueMachine {
  readonly events = new EventBus<StatueEvents>();
  readonly bushes: number;

  private phaseName: StatuePhase = 'intro';
  private phaseLeft = 0;
  private plans: StatueTrialPlan[] = [];
  private cursor = 0;
  private practiceQueue: StatueTrialPlan[] = [];
  private isiLeft = 0;
  private recorded: StatueTrial[] = [];
  private goMissRun = 0;
  private readonly runner: TrialRunner;
  private currentView: StatueTrialView | null = null;
  private readonly startedAt: number;
  private readonly startedIso: string;

  constructor(
    private readonly level: StatueLevel,
    private readonly rng: Rng,
    private readonly clock: Clock,
    private readonly opts: StatueMachineOptions,
  ) {
    this.bushes = bushCountFor(level.level);
    this.plans = generateStatueTrials(level, rng, opts.trialCount);
    this.startedAt = clock.now();
    this.startedIso = new Date().toISOString();
    this.runner = new TrialRunner(clock, level.visibleMs, {
      step: (step) => this.events.emit('step', { step }),
      feedback: (kind) => this.events.emit('feedback', { kind, bush: this.currentView?.bush ?? 0 }),
      done: (trial) => this.onTrialDone(trial),
    });
  }

  get phase(): StatuePhase {
    return this.phaseName;
  }

  get trialStep(): TrialStep {
    return this.runner.step;
  }

  get trials(): readonly StatueTrial[] {
    return this.recorded;
  }

  /** A kör haladása 0..1 (a lemenő nap / kosár ehhez igazodhat). */
  get progress(): number {
    return this.plans.length ? this.recorded.length / this.plans.length : 0;
  }

  start(): void {
    if (this.opts.showIntro) this.enter('intro', this.opts.introMs ?? INTRO_MS);
    else this.enterTrials();
  }

  tick(dtMs: number): void {
    switch (this.phaseName) {
      case 'intro':
      case 'ruleSwitch':
      case 'outro':
        this.phaseLeft -= dtMs;
        if (this.phaseLeft <= 0) this.phaseEnded();
        return;
      case 'practice':
      case 'switchPractice':
      case 'trials':
        if (this.runner.step !== 'idle') return this.runner.tick(dtMs);
        this.isiLeft -= dtMs;
        if (this.isiLeft <= 0) this.beginNext();
        return;
      default:
        return;
    }
  }

  /** Koppintás az állatra (vagy pillangóra). A találatvizsgálat a jelenet dolga. */
  tapTarget(t: number): void {
    if (this.phaseName === 'attention') return this.continueAfterAttention();
    if (!this.runner.tap(t)) this.events.emit('emptyTap', { t });
  }

  tapEmpty(t: number): void {
    if (this.phaseName === 'attention') return this.continueAfterAttention();
    this.events.emit('emptyTap', { t });
  }

  /** Háttérbe kerülés: a folyamatban lévő próba nyom nélkül megszakad, folytatáskor újra jön. */
  pause(): void {
    const view = this.currentView;
    if (this.runner.step !== 'idle' && view && !this.runner.responded) {
      this.runner.abort();
      if (view.practice)
        this.practiceQueue.unshift({ stimulus: view.stimulus, ruleSet: view.ruleSet });
      else this.cursor--;
      this.currentView = null;
      this.isiLeft = this.level.isiMs;
    }
  }

  continueAfterAttention(): void {
    if (this.phaseName !== 'attention') return;
    this.goMissRun = 0;
    this.isiLeft = this.level.isiMs;
    this.enter('trials', 0);
  }

  /** `completed`: a kör végigment. A `levelUp`-ot a hívó állítja (a nehézség az előzményekből számol). */
  result(playerId: string, completed = this.phaseName === 'done'): StatueResult {
    return {
      gameId: 'statue',
      playerId,
      startedAt: this.startedIso,
      durationMs: Math.round(this.clock.now() - this.startedAt),
      level: this.level.level,
      completed,
      levelUp: false,
      trials: this.recorded,
      ...statueMetrics(this.recorded),
    };
  }

  private enterTrials(): void {
    this.isiLeft = isiFor(this.level, this.rng);
    this.enter('trials', 0);
  }

  private phaseEnded(): void {
    if (this.phaseName === 'intro') {
      this.practiceQueue = PRACTICE.map((stimulus) => ({ stimulus, ruleSet: 'A' as const }));
      this.isiLeft = this.level.isiMs;
      this.enter('practice', 0);
    } else if (this.phaseName === 'ruleSwitch') {
      this.practiceQueue = SWITCH_PRACTICE.map((stimulus) => ({ stimulus, ruleSet: 'B' as const }));
      this.isiLeft = this.level.isiMs;
      this.enter('switchPractice', 0);
    } else if (this.phaseName === 'outro') {
      this.enter('done', 0);
    }
  }

  private beginNext(): void {
    const practice = this.phaseName !== 'trials';
    let plan: StatueTrialPlan | undefined;
    let index: number;
    if (practice) {
      plan = this.practiceQueue.shift();
      index = -1;
      if (!plan) {
        this.enterTrials();
        return;
      }
    } else {
      plan = this.plans[this.cursor];
      index = this.cursor++;
    }
    if (!plan) return; // nem fordulhat elő: a végét az onTrialDone kezeli

    const view: StatueTrialView = {
      index,
      practice,
      stimulus: plan.stimulus,
      ruleSet: plan.ruleSet,
      bush: this.rng.int(0, this.bushes - 1),
    };
    this.currentView = view;
    this.events.emit('trial', view);
    this.runner.begin({ index, stimulus: plan.stimulus, ruleSet: plan.ruleSet });
  }

  private onTrialDone(trial: StatueTrial): void {
    const view = this.currentView;
    this.currentView = null;
    this.isiLeft = isiFor(this.level, this.rng);
    if (!view || view.practice) return;

    this.recorded.push(trial);
    if (trial.stimulus === 'go')
      this.goMissRun = trial.response === 'none' ? this.goMissRun + 1 : 0;

    const finished = this.cursor >= this.plans.length;
    if (finished) return this.enter('outro', this.opts.outroMs ?? OUTRO_MS);

    const switchNow = this.level.ruleSwitch && this.plans[this.cursor]!.ruleSet !== trial.ruleSet;
    if (switchNow) return this.enter('ruleSwitch', this.opts.ruleSwitchMs ?? RULE_SWITCH_MS);

    if (this.goMissRun >= ATTENTION_AFTER_MISSES) this.enter('attention', 0);
  }

  private enter(phase: StatuePhase, ms: number): void {
    this.phaseName = phase;
    this.phaseLeft = ms;
    this.events.emit('phase', { phase });
  }
}
