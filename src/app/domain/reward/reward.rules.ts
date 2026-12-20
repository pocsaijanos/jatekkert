import { GameId, SessionResult } from '../model';
import { WorldItemKind } from '../world/world.types';

export interface RewardRule {
  readonly gameId: GameId;
  readonly when: (r: SessionResult) => boolean;
  /** Ha nincs variant, a világ soron következő változata jön (`nextVariant`), nem véletlen. */
  readonly grant: { readonly kind: WorldItemKind; readonly variant?: string };
}

/**
 * A jutalmazás összes szabálya egy helyen. Egy befejezett kör egy elemet ad, kiszámíthatóan.
 * Teljesítménytől nem függ (nincs „jó kör = több jutalom”), csak attól, hogy a kör lezárult.
 */
export const REWARD_RULES: readonly RewardRule[] = [
  { gameId: 'statue', when: (r) => r.completed, grant: { kind: 'flower' } },
  { gameId: 'peek-feed', when: (r) => r.completed, grant: { kind: 'animal' } },
  { gameId: 'path', when: (r) => r.completed, grant: { kind: 'path' } },
  { gameId: 'harvest', when: (r) => r.completed, grant: { kind: 'tree' } },
];
