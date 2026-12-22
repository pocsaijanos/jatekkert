import { PATH_MAX_LEVEL, PathResult } from '../path/path.types';
import { LevelStrategy } from './level-strategy';

export const PATH_UP_MAX_DEVIATION = 0.5;
export const PATH_UP_MAX_STOPS = 3;
export const PATH_DOWN_DEVIATION = 0.9;
export const PATH_DOWN_STOPS = 10;

/** Útvonal: jó kör = az út közepén maradt, és alig állt meg. */
export class PathDifficulty extends LevelStrategy<PathResult> {
  constructor() {
    super(PATH_MAX_LEVEL);
  }

  protected isGood(r: PathResult): boolean {
    return r.meanDeviation <= PATH_UP_MAX_DEVIATION && r.stops <= PATH_UP_MAX_STOPS;
  }

  protected isHard(r: PathResult): boolean {
    return r.meanDeviation > PATH_DOWN_DEVIATION || r.stops >= PATH_DOWN_STOPS;
  }
}
