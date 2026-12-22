import { HarvestSorterResult } from '../harvest/harvest.types';
import { PathResult } from '../path/path.types';
import { StatueResult } from '../statue/statue.types';

/** Teszt-körök: alapból befejezett, hibátlan 1. szintű kör. */
export const statueRound = (o: Partial<StatueResult> = {}): StatueResult => ({
  gameId: 'statue',
  startedAt: '2026-12-20T10:00:00.000Z',
  durationMs: 90_000,
  level: 1,
  completed: true,
  levelUp: false,
  trials: [],
  accuracy: 1,
  goHitRate: 1,
  falseAlarmRate: 0,
  medianRtMs: 500,
  ...o,
});

export const pathRound = (o: Partial<PathResult> = {}): PathResult => ({
  gameId: 'path',
  startedAt: '2026-12-20T10:00:00.000Z',
  durationMs: 90_000,
  level: 1,
  completed: true,
  levelUp: false,
  traces: [],
  meanDeviation: 0.1,
  stops: 0,
  reversals: 0,
  ...o,
});

export const harvestRound = (o: Partial<HarvestSorterResult> = {}): HarvestSorterResult => ({
  gameId: 'harvest-sort',
  startedAt: '2026-12-20T10:00:00.000Z',
  durationMs: 90_000,
  level: 1,
  completed: true,
  levelUp: false,
  trials: [],
  accuracy: 1,
  medianMs: 2000,
  ...o,
});
