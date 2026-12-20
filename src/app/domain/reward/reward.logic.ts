import { SessionResult } from '../model';
import { nextVariant } from '../world/world.logic';
import { PendingReward, WorldState } from '../world/world.types';
import { RewardRule } from './reward.rules';

/**
 * Egy kör (egyéni: 1 eredmény, közös: 2 eredmény) legfeljebb egy jutalmat ad.
 * Közös játéknál a jutalom mindkét játékosé, és elég, ha egyikük eredménye teljesíti a szabályt.
 */
export function evaluateReward(
  rules: readonly RewardRule[],
  results: readonly SessionResult[],
  sessionId: number,
  world: WorldState,
  newId: () => string,
): PendingReward | null {
  if (results.length === 0) return null;
  const gameId = results[0]!.gameId;
  if (results.some((r) => r.gameId !== gameId)) {
    throw new Error('evaluateReward: egy kör eredményei csak ugyanabból a játékból származhatnak');
  }

  const rule = rules.find((r) => r.gameId === gameId && results.some((res) => r.when(res)));
  if (!rule) return null;

  return {
    id: newId(),
    kind: rule.grant.kind,
    variant: rule.grant.variant ?? nextVariant(world, rule.grant.kind),
    earnedBy: [...new Set(results.map((r) => r.playerId))],
    earnedFrom: { gameId, sessionId },
  };
}
