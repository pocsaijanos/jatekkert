import type { Rng } from '../../core/rng';
import { FLIPPABLE, PATHS_PER_ROUND, PathLevel, PathRoute } from './path.types';

/**
 * Egy kör útvonalai: egy könnyű bemelegítő, majd a szint készletéből ismétlés nélkül a többi. A
 * sorrend és a tükrözés véletlen, ezért két kör ritkán egyforma, de a nehézsége ugyanaz.
 */
export function pickRoutes(level: PathLevel, rng: Rng): PathRoute[] {
  const first = rng.pick(level.warmup);
  const rest = rng.shuffle(level.pool.filter((s) => s !== first)).slice(0, PATHS_PER_ROUND - 1);
  return [first, ...rest].map((shape) => ({
    shape,
    flipped: FLIPPABLE.has(shape) && rng.next() < 0.5,
  }));
}
