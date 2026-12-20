/** A játékok, profilok és eredmények közös típusai. Tiszta TypeScript, Angular- és Pixi-mentes. */

/** `playground`: fejlesztői játszótér, nem kerül a gyerekmenübe. */
export type GameId = 'statue' | 'peek-feed' | 'path' | 'harvest' | 'gate' | 'playground';
export type Skill = 'inhibition' | 'working-memory' | 'flexibility' | 'fine-motor' | 'cause-effect';
/** toddler: 2 éves (húg, bal oldal), preschool: 4 éves (báty, jobb oldal). */
export type AgeBand = 'toddler' | 'preschool';

export const AVATARS = ['bunny', 'bear', 'fox', 'owl', 'hedgehog', 'frog'] as const;
export type AvatarId = (typeof AVATARS)[number];

/** Nincs „lányos/fiús” alapszín, a gyerek választ. */
export const PROFILE_COLORS = [
  '#f2b8c6',
  '#9cc3e6',
  '#f6d77a',
  '#8fd1c1',
  '#b7a6e0',
  '#f6c9a0',
] as const;
export type ProfileColor = (typeof PROFILE_COLORS)[number];

/** Álnév sincs: a profil egy avatar és egy szín. A szülő a felületen az avatarról ismeri fel. */
export interface PlayerProfile {
  readonly id: string;
  readonly avatar: AvatarId;
  readonly color: ProfileColor;
  readonly ageBand: AgeBand;
  readonly createdAt: string; // ISO
}

export interface SessionResult {
  gameId: GameId;
  playerId: string;
  startedAt: string; // ISO
  durationMs: number;
  level: number;
  completed: boolean;
  levelUp: boolean;
}

/** Mentett kör: az eredmény mellett a játékspecifikus részletek (pl. Szobor-próbák). */
export interface StoredSession<TDetails = unknown> extends SessionResult {
  id?: number; // Dexie ++id
  details?: TDetails;
}
