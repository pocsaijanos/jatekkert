import type { Clock } from '../../core/clock';
import { PARTNER_ROLES, SessionResult } from '../model';

export const DEFAULT_SESSION_LIMIT_MIN = 10;
/** Ennyi háttérben töltött idő után a következő megnyitás új alkalom (pl. másnap reggel). */
export const IDLE_RESET_MS = 30 * 60_000;

/**
 * Egy alkalom ideje. Csak az előtérben töltött idő számít: a háttérben (app bezárva, iPad lezárva)
 * a nap nem megy le. A kerettől függetlenül nem szakít félbe kört: a lejárat csak a következő
 * játékválasztásnál számít (búcsúképernyő), visszaszámláló nincs.
 */
export class SessionTimer {
  private startedAt: number | null = null;
  private hiddenAt: number | null = null;
  private hiddenTotal = 0;

  constructor(private readonly clock: Clock) {}

  get started(): boolean {
    return this.startedAt !== null;
  }

  begin(): void {
    this.startedAt = this.clock.now();
    this.hiddenAt = null;
    this.hiddenTotal = 0;
  }

  hide(): void {
    if (this.startedAt !== null && this.hiddenAt === null) this.hiddenAt = this.clock.now();
  }

  show(): void {
    if (this.hiddenAt === null) return;
    const gap = this.clock.now() - this.hiddenAt;
    this.hiddenAt = null;
    if (gap > IDLE_RESET_MS) this.startedAt = null;
    else this.hiddenTotal += gap;
  }

  elapsedMs(): number {
    if (this.startedAt === null) return 0;
    const end = this.hiddenAt ?? this.clock.now();
    return Math.max(0, end - this.startedAt - this.hiddenTotal);
  }

  /** 0 = a nap fent van, 1 = lement. */
  progress(limitMin: number): number {
    return Math.min(1, this.elapsedMs() / (Math.max(1, limitMin) * 60_000));
  }

  isOver(limitMin: number): boolean {
    return this.progress(limitMin) >= 1;
  }
}

/** A helyi nap kezdete ISO-ban (a mai játékidő lekérdezéséhez). */
export function startOfLocalDay(now: Date): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

/**
 * Összes játékidő percben (kerekítve). A közös kör két eredményt ment ugyanarról az időről, ezért a
 * jobb oldali szerepé nem számít bele.
 */
export function playedMinutes(
  sessions: readonly Pick<SessionResult, 'gameId' | 'durationMs'>[],
): number {
  const ms = sessions
    .filter((s) => !PARTNER_ROLES.includes(s.gameId))
    .reduce((sum, s) => sum + Math.max(0, s.durationMs), 0);
  return Math.round(ms / 60_000);
}
