import type { Rng } from '../../core/rng';
import { FRUIT_COLORS, FRUIT_SHAPES, Fruit, HarvestLevel, SortRule } from './harvest.types';

/** 0..kinds-1 sorszámok, mindegyikből (közel) ugyanannyi, véletlen sorrendben. */
const balanced = (count: number, kinds: number, rng: Rng): number[] =>
  rng.shuffle(Array.from({ length: count }, (_, i) => i % kinds));

/**
 * Egy kör gyümölcsei. Minden szabály-szakaszban minden kosárba nagyjából ugyanannyi jut. `mixed`
 * szinten a másik tulajdonság is kiegyensúlyozott, de független, így nem árulja el a megoldást.
 */
export function generateFruits(level: HarvestLevel, rng: Rng, total: number): Fruit[] {
  const { baskets, rules, mixed } = level;
  const perRule = Math.ceil(total / rules.length);
  return rules.flatMap((rule, part) => {
    const count = Math.min(perRule, total - part * perRule);
    const targets = balanced(count, baskets, rng);
    const others = mixed ? balanced(count, baskets, rng) : targets;
    return targets.map((basket, i) => ({
      id: part * perRule + i,
      color: FRUIT_COLORS[rule === 'color' ? basket : others[i]!]!,
      shape: FRUIT_SHAPES[rule === 'shape' ? basket : others[i]!]!,
      rule: rule as SortRule,
      basket,
    }));
  });
}
