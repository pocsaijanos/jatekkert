import type { Container } from 'pixi.js';
import type { GameId } from '../../domain/model';
import type { GameResult } from '../../domain/results';
import type { Clock } from '../clock';
import type { Unsubscribe } from '../event-bus';
import type { InputZone } from '../input/input-surface';
import type { Rect } from '../input/pointer-router';
import type { Rng } from '../rng';
import type { SoundService } from '../sound/sound.service';

export type FrameCallback = (now: number, dtMs: number) => void;

export interface GameContext {
  /** A modul saját rétege. A koordináták globálisak (stage = InputSurface = CSS px). */
  readonly stage: Container;
  /** A modul InputZone-jának aktuális területe. Átméretezéskor változik, ezért képkockánként olvasandó. */
  readonly bounds: Rect;
  readonly sound: SoundService;
  readonly clock: Clock;
  readonly input: InputZone;
  readonly rng: Rng;
  /** Képkocka-callback. Szünetben nem hívódik, a `dtMs` felülről korlátos (háttérből visszatérés után sincs ugrás). */
  onFrame(cb: FrameCallback): Unsubscribe;
  /** A modul köre véget ért. A GameHost akkor zár, ha minden futó modulja jelzett. */
  finish(): void;
}

/**
 * Egy játék (vagy a közös játék egy szerepe). A kezdeti beállításait a konstruktorban kapja. Nem
 * tud a nehézségről, a perzisztenciáról és a képernyőkről: a végén visszaad egy eredményt.
 */
export interface GameModule<TResult extends GameResult = GameResult> {
  readonly id: GameId;
  start(ctx: GameContext): void;
  pause(): void;
  resume(): void;
  stop(): TResult;
}
