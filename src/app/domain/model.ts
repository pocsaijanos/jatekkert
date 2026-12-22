/** A játékok és eredmények közös típusai. Tiszta TypeScript, Angular- és Pixi-mentes. */

/**
 * Egy játékmodul azonosítója, egyben a mentett kör típusa. A közös játék két szerepe két külön
 * modul (felfedő és válaszoló), ezért két külön azonosító.
 */
export const GAME_IDS = [
  'statue',
  'path',
  'peek-reveal',
  'peek-respond',
  'harvest-shake',
  'harvest-sort',
] as const;
export type GameId = (typeof GAME_IDS)[number];

/** A közös játékok jobb oldali szerepei: ugyanaz a kör, mint a bal oldalé, ezért ideje nem adódik össze. */
export const PARTNER_ROLES: readonly GameId[] = ['peek-respond', 'harvest-sort'];

/** Egy kör ideje; a játékmodul alaposztálya méri. */
export interface RoundTiming {
  readonly startedAt: string; // ISO
  readonly durationMs: number;
}

/** Egy lezárt kör közös mezői. Gyereket azonosító adat nincs benne. */
export interface SessionResult extends RoundTiming {
  readonly gameId: GameId;
  readonly level: number;
  readonly completed: boolean;
  readonly levelUp: boolean;
}
