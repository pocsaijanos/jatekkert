import { SessionResult } from '../model';

export interface StatueLevel {
  readonly level: number;
  readonly goRatio: number;
  readonly visibleMs: number;
  readonly isiMs: number;
  readonly isiJitterMs: number;
  readonly distractorRatio: number;
  /** Legfeljebb ennyi no-go jöhet egymás után. */
  readonly maxConsecutiveNoGo: number;
  readonly ruleSwitch: boolean;
}

/** Kiinduló értékek a design.md alapján, hangolandók. */
export const STATUE_LEVELS: readonly StatueLevel[] = [
  {
    level: 1,
    goRatio: 0.8,
    visibleMs: 2500,
    isiMs: 1500,
    isiJitterMs: 200,
    distractorRatio: 0,
    maxConsecutiveNoGo: 2,
    ruleSwitch: false,
  },
  {
    level: 2,
    goRatio: 0.75,
    visibleMs: 2000,
    isiMs: 1200,
    isiJitterMs: 200,
    distractorRatio: 0,
    maxConsecutiveNoGo: 2,
    ruleSwitch: false,
  },
  {
    level: 3,
    goRatio: 0.75,
    visibleMs: 1700,
    isiMs: 1000,
    isiJitterMs: 200,
    distractorRatio: 0.1,
    maxConsecutiveNoGo: 2,
    ruleSwitch: false,
  },
  {
    level: 4,
    goRatio: 0.7,
    visibleMs: 1500,
    isiMs: 1000,
    isiJitterMs: 200,
    distractorRatio: 0.1,
    maxConsecutiveNoGo: 2,
    ruleSwitch: false,
  },
  {
    level: 5,
    goRatio: 0.75,
    visibleMs: 1700,
    isiMs: 1200,
    isiJitterMs: 200,
    distractorRatio: 0.1,
    maxConsecutiveNoGo: 2,
    ruleSwitch: true,
  },
];

export const STATUE_MAX_LEVEL = STATUE_LEVELS.length;

export type StatueStimulus = 'go' | 'nogo' | 'distractor';

export interface StatueTrial {
  readonly index: number;
  readonly stimulus: StatueStimulus;
  readonly ruleSet: 'A' | 'B';
  readonly shownAt: number;
  /** anticipation: az előbukkanási animáció vége előtti koppintás. Nem számít találatnak. */
  readonly response: 'tap' | 'none' | 'anticipation';
  readonly rtMs?: number;
}

export interface StatueMetrics {
  readonly accuracy: number;
  readonly goHitRate: number;
  readonly falseAlarmRate: number;
  readonly distractorTapRate?: number;
  readonly medianRtMs: number;
  readonly postSwitchAccuracy?: number;
}

export interface StatueResult extends SessionResult, StatueMetrics {
  readonly gameId: 'statue';
  readonly trials: readonly StatueTrial[];
}
