import { GameId } from '../model';

export type ZoneId = 'meadow' | 'pond' | 'hill';
export type WorldItemKind = 'flower' | 'animal' | 'path' | 'house' | 'bridge' | 'tree';

/** A zónák nyílási sorrendje: rét → tópart → domb. */
export const ZONE_ORDER: readonly ZoneId[] = ['meadow', 'pond', 'hill'];
/** Ennyi elemtől számít egy zóna telinek. Ekkor nyílik a következő. */
export const ZONE_CAPACITY: Readonly<Record<ZoneId, number>> = { meadow: 12, pond: 12, hill: 16 };

/** Változatok elemtípusonként. A soron következő változat determinisztikus, nem véletlen. */
export const VARIANTS: Readonly<Record<WorldItemKind, readonly string[]>> = {
  flower: ['tulip', 'daisy', 'poppy', 'bell', 'sunflower'],
  animal: ['bunny', 'bear', 'hedgehog', 'duck', 'squirrel'],
  path: ['stones', 'planks'],
  house: ['cottage', 'treehouse'],
  bridge: ['wooden'],
  tree: ['apple', 'pear', 'cherry'],
};

export interface EarnedFrom {
  readonly gameId: GameId;
  readonly sessionId: number;
}

export interface PendingReward {
  readonly id: string;
  readonly kind: WorldItemKind;
  readonly variant: string;
  readonly earnedBy: readonly string[]; // playerId-k, közös játéknál kettő
  readonly earnedFrom: EarnedFrom;
}

export interface WorldItem extends PendingReward {
  readonly zone: ZoneId;
  readonly x: number; // zóna-relatív, 0..1
  readonly y: number;
  readonly placedAt: string; // ISO
}

export interface WorldState {
  readonly schemaVersion: 1;
  readonly unlockedZones: readonly ZoneId[];
  readonly items: readonly WorldItem[];
  readonly pendingRewards: readonly PendingReward[];
}
