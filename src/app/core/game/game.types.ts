import type { Container } from 'pixi.js';
import type { Clock } from '../clock';
import type { EventBus, Unsubscribe } from '../event-bus';
import type { InputZone } from '../input/input-surface';
import type { Rect } from '../input/pointer-router';
import type { Rng } from '../rng';
import type { SoundService } from '../sound/sound.service';

/** `playground`: fejlesztői játszótér a platformréteg kipróbálásához, nem kerül a gyerekmenübe. */
export type GameId = 'statue' | 'peek-feed' | 'path' | 'harvest' | 'gate' | 'playground';
export type Skill = 'inhibition' | 'working-memory' | 'flexibility' | 'fine-motor' | 'cause-effect';
export type AgeBand = 'toddler' | 'preschool';

export interface PlayerProfile {
  readonly id: string;
  readonly avatar: string;
  readonly ageBand: AgeBand;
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

/**
 * Játékszintű események (visszajelzés, koop-csővezeték). A konkrét játékok
 * a saját, szűkített eseménytérképüket használják. A host csak továbbítja őket.
 */
export type GameEvents = Record<string, unknown>;

export type FrameCallback = (now: number, dtMs: number) => void;

export interface GameContext {
  /** A modul saját rétege. A koordináták globálisak (stage = InputSurface = CSS px). */
  readonly stage: Container;
  /** A modul InputZone-jának aktuális területe. Átméretezéskor változik, ezért képkockánként olvasandó. */
  readonly bounds: Rect;
  readonly events: EventBus<GameEvents>;
  readonly sound: SoundService;
  readonly clock: Clock;
  readonly input: InputZone;
  readonly rng: Rng;
  readonly player: PlayerProfile;
  /** Képkocka-callback. Szünetben nem hívódik, a `dtMs` felülről korlátos (háttérből visszatérés után sincs ugrás). */
  onFrame(cb: FrameCallback): Unsubscribe;
}

/**
 * Egy játék. Nem tud a világról, a jutalmakról és a perzisztenciáról:
 * eseményeket ad le, és a végén visszaad egy `SessionResult`-ot.
 */
export interface GameModule<TLevel = unknown, TResult extends SessionResult = SessionResult> {
  readonly id: GameId;
  readonly skills: readonly Skill[];
  start(ctx: GameContext, level: TLevel): void;
  pause(): void;
  resume(): void;
  stop(): TResult;
}
