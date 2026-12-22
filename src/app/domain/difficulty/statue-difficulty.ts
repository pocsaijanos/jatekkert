import { STATUE_MAX_LEVEL, StatueResult } from '../statue/statue.types';
import { LevelStrategy } from './level-strategy';

export const STATUE_UP_ACCURACY = 0.85;
export const STATUE_UP_MAX_FALSE_ALARM = 0.2;
export const STATUE_DOWN_ACCURACY = 0.6;

/** Szobor: jó kör = pontos és nem impulzív (kevés téves riasztás). */
export class StatueDifficulty extends LevelStrategy<StatueResult> {
  constructor() {
    super(STATUE_MAX_LEVEL);
  }

  protected isGood(r: StatueResult): boolean {
    return r.accuracy >= STATUE_UP_ACCURACY && r.falseAlarmRate <= STATUE_UP_MAX_FALSE_ALARM;
  }

  protected isHard(r: StatueResult): boolean {
    return r.accuracy < STATUE_DOWN_ACCURACY;
  }
}
