import { HARVEST_MAX_LEVEL, HarvestSorterResult } from '../harvest/harvest.types';
import { LevelStrategy } from './level-strategy';

/** 12 gyümölcsből legalább 10 elsőre jó. */
export const HARVEST_UP_ACCURACY = 0.8;
/** Két kosárnál a találgatás kb. 0,5-öt ad, ez alatt a szint biztosan nehéz. */
export const HARVEST_DOWN_ACCURACY = 0.6;

/** Almaszüret: jó kör = a gyümölcsök többsége elsőre jó kosárba kerül. A tempó nem számít. */
export class HarvestDifficulty extends LevelStrategy<HarvestSorterResult> {
  constructor() {
    super(HARVEST_MAX_LEVEL);
  }

  protected isGood(r: HarvestSorterResult): boolean {
    return r.accuracy >= HARVEST_UP_ACCURACY;
  }

  protected isHard(r: HarvestSorterResult): boolean {
    return r.accuracy < HARVEST_DOWN_ACCURACY;
  }
}
