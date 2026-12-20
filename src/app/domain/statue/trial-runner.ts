import type { Clock } from '../../core/clock';
import { StatueStimulus, StatueTrial } from './statue.types';

export const EMERGE_MS = 200;
export const HIDE_MS = 200;
/** A válasz utáni visszajelző animáció (rágcsálás, nyújtózás) ideje, mielőtt az állat elbújik. */
export const FEEDBACK_HOLD_MS = 700;

export type TrialStep = 'idle' | 'emerging' | 'visible' | 'feedback' | 'hiding';
export type FeedbackKind = 'feed' | 'stretch' | 'calm' | 'missed' | 'flutter';

export interface TrialSpec {
  readonly index: number;
  readonly stimulus: StatueStimulus;
  readonly ruleSet: 'A' | 'B';
}

export interface TrialListener {
  step?(step: TrialStep): void;
  feedback?(kind: FeedbackKind): void;
  /** A próba lezárult (elbújt). */
  done?(trial: StatueTrial): void;
}

/**
 * Egy Go/No-Go próba életciklusa: előbukkanás (200 ms) → látható ablak → [visszajelzés] → eltűnés (200 ms).
 * - csak az első koppintás számít;
 * - az előbukkanás alatti koppintás anticipáció (nem találat);
 * - a reakcióidő a látható ablak kezdetétől számít, abszolút időben (`Clock`, illetve az esemény ideje).
 * A Szobor és a Kukucs-Etetés báty-oldala is ezt használja.
 */
export class TrialRunner {
  private stepName: TrialStep = 'idle';
  private left = 0;
  private spec: TrialSpec | null = null;
  private response: StatueTrial['response'] = 'none';
  private rtMs: number | undefined;
  private shownAt = 0;

  constructor(
    private readonly clock: Clock,
    private readonly visibleMs: number,
    private readonly listener: TrialListener,
  ) {}

  get step(): TrialStep {
    return this.stepName;
  }

  get current(): TrialSpec | null {
    return this.spec;
  }

  get responded(): boolean {
    return this.response !== 'none';
  }

  begin(spec: TrialSpec): void {
    this.spec = spec;
    this.response = 'none';
    this.rtMs = undefined;
    this.shownAt = 0;
    this.go('emerging', EMERGE_MS);
  }

  /** Megszakítás (szünet): a próba nyom nélkül eltűnik, a hívó újrakezdi. */
  abort(): void {
    this.spec = null;
    this.go('idle', 0);
  }

  /** Koppintás az ingerre. Igaz, ha ez a próba első válasza volt. */
  tap(t: number): boolean {
    if (this.responded || !this.spec) return false;
    if (this.stepName === 'emerging') {
      this.response = 'anticipation';
      return true; // naplózzuk, de a próba fut tovább, visszajelzés nélkül
    }
    if (this.stepName !== 'visible') return false;
    this.response = 'tap';
    this.rtMs = Math.max(0, Math.round(t - this.shownAt));
    this.listener.feedback?.(this.feedbackFor(true));
    this.left = 0; // a látható ablak hátralévő része elmarad
    this.go('feedback', FEEDBACK_HOLD_MS);
    return true;
  }

  tick(dtMs: number): void {
    if (this.stepName === 'idle') return;
    this.left -= dtMs;
    while (this.left <= 0 && this.step !== 'idle') this.advance();
  }

  private advance(): void {
    switch (this.stepName) {
      case 'emerging':
        this.shownAt = this.clock.now();
        // Anticipáció után a látható ablak válasz nélkülinek számít a visszajelzésben (nincs „jutalom” a korai koppintásért).
        return this.go('visible', this.visibleMs);
      case 'visible':
        this.listener.feedback?.(this.feedbackFor(this.response === 'tap'));
        return this.go('feedback', FEEDBACK_HOLD_MS);
      case 'feedback':
        return this.go('hiding', HIDE_MS);
      case 'hiding': {
        const spec = this.spec!;
        const trial: StatueTrial = {
          index: spec.index,
          stimulus: spec.stimulus,
          ruleSet: spec.ruleSet,
          shownAt: this.shownAt,
          response: this.response,
          ...(this.rtMs !== undefined ? { rtMs: this.rtMs } : {}),
        };
        this.spec = null;
        this.go('idle', 0);
        this.listener.done?.(trial);
        return;
      }
    }
  }

  private feedbackFor(tapped: boolean): FeedbackKind {
    const s = this.spec!.stimulus;
    if (s === 'distractor') return 'flutter';
    if (s === 'go') return tapped ? 'feed' : 'missed';
    return tapped ? 'stretch' : 'calm';
  }

  private go(step: TrialStep, ms: number): void {
    this.stepName = step;
    this.left += ms;
    if (step === 'idle') this.left = 0;
    this.listener.step?.(step);
  }
}
