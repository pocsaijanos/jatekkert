import {
  PendingReward,
  VARIANTS,
  WorldItemKind,
  WorldState,
  ZONE_CAPACITY,
  ZONE_ORDER,
  ZoneId,
} from './world.types';

/** Érvénytelen világművelet. Programhiba, nem a gyerek hibája: a UI nem engedheti meg. */
export class WorldError extends Error {
  override readonly name = 'WorldError';
}

export interface PlaceResult {
  readonly state: WorldState;
  /** Ha a lerakással megtelt a zóna, és nyílt egy új, ez az új zóna. A UI ilyenkor ünnepel. */
  readonly unlocked: ZoneId | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function initialWorld(): WorldState {
  return { schemaVersion: 1, unlockedZones: ['meadow'], items: [], pendingRewards: [] };
}

/**
 * A következő változat egy elemtípusból. Körbejár a változatokon a már megszerzett (lerakott és
 * lerakatlan) elemek száma alapján, így kiszámítható: nincs véletlen jutalom.
 */
export function nextVariant(state: WorldState, kind: WorldItemKind): string {
  const owned =
    state.items.filter((i) => i.kind === kind).length +
    state.pendingRewards.filter((r) => r.kind === kind).length;
  const variants = VARIANTS[kind];
  return variants[owned % variants.length]!;
}

export function addPending(state: WorldState, reward: PendingReward): WorldState {
  if (
    state.pendingRewards.some((r) => r.id === reward.id) ||
    state.items.some((i) => i.id === reward.id)
  ) {
    return state;
  }
  return { ...state, pendingRewards: [...state.pendingRewards, reward] };
}

export function itemCount(state: WorldState, zone: ZoneId): number {
  return state.items.filter((i) => i.zone === zone).length;
}

export function isZoneFull(state: WorldState, zone: ZoneId): boolean {
  return itemCount(state, zone) >= ZONE_CAPACITY[zone];
}

/** A gyerek maga húzza az új elemet oda, ahová akarja. A koordináta zóna-relatív (0..1). */
export function placePending(
  state: WorldState,
  pendingId: string,
  zone: ZoneId,
  x: number,
  y: number,
  placedAt: string,
): PlaceResult {
  const reward = state.pendingRewards.find((r) => r.id === pendingId);
  if (!reward) throw new WorldError(`Nincs ilyen lerakatlan jutalom: ${pendingId}`);
  if (!state.unlockedZones.includes(zone)) throw new WorldError(`A zóna még zárva van: ${zone}`);
  if (isZoneFull(state, zone)) throw new WorldError(`A zóna tele van: ${zone}`);

  const placed: WorldState = {
    ...state,
    pendingRewards: state.pendingRewards.filter((r) => r.id !== pendingId),
    items: [...state.items, { ...reward, zone, x: clamp01(x), y: clamp01(y), placedAt }],
  };

  const unlocked = isZoneFull(placed, zone) ? nextLockedZone(placed) : null;
  return {
    state: unlocked ? { ...placed, unlockedZones: [...placed.unlockedZones, unlocked] } : placed,
    unlocked,
  };
}

/** Már lerakott elem áthelyezése a saját zónáján belül (szabad rendezgetés). */
export function moveItem(state: WorldState, itemId: string, x: number, y: number): WorldState {
  if (!state.items.some((i) => i.id === itemId))
    throw new WorldError(`Nincs ilyen elem: ${itemId}`);
  return {
    ...state,
    items: state.items.map((i) => (i.id === itemId ? { ...i, x: clamp01(x), y: clamp01(y) } : i)),
  };
}

function nextLockedZone(state: WorldState): ZoneId | null {
  return ZONE_ORDER.find((z) => !state.unlockedZones.includes(z)) ?? null;
}
