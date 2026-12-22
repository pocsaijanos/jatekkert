import { Injectable, inject } from '@angular/core';
import { SESSION_REPOSITORY } from '../data/tokens';
import { LevelStrategy } from '../domain/difficulty/level-strategy';
import { HarvestDifficulty } from '../domain/difficulty/harvest-difficulty';
import { PathDifficulty } from '../domain/difficulty/path-difficulty';
import { StatueDifficulty } from '../domain/difficulty/statue-difficulty';
import { SessionResult } from '../domain/model';
import { startOfLocalDay } from '../domain/parent/session-timer';
import { GestureProgression } from '../domain/peek/gesture-progression';
import { Gesture } from '../domain/peek/peek.types';
import { GameResult, ResultOf, StoredSession } from '../domain/results';

/** Ennyi kör elég a döntéshez (2 kör a szintlépéshez, plusz tartalék). */
const HISTORY_LIMIT = 10;
/** Ennyi nap szünet után újra jön a bemutató és a gyakorlás. */
const INTRO_AFTER_DAYS = 7;
const DAY_MS = 86_400_000;

/** A szintes játékok. */
export type LeveledGame = 'statue' | 'path' | 'harvest-sort';

export interface RoundStart {
  readonly level: number;
  readonly showIntro: boolean;
}

/**
 * Egy kör eleje és vége. A szint, a bemutató és a mozdulat a mentett körökből számolódik, ezért
 * nincs külön „aktuális szint” állapot, ami elcsúszhatna tőlük.
 * Tárolási hiba soha nem állíthatja meg a gyereket: olvasásnál előzmény nélkül indul a kör,
 * mentésnél a hiba csak a konzolra kerül.
 */
@Injectable({ providedIn: 'root' })
export class RoundService {
  private readonly sessions = inject(SESSION_REPOSITORY);
  private readonly strategies: { readonly [G in LeveledGame]: LevelStrategy<ResultOf<G>> } = {
    statue: new StatueDifficulty(),
    path: new PathDifficulty(),
    'harvest-sort': new HarvestDifficulty(),
  };

  async start<G extends LeveledGame>(gameId: G, now = new Date()): Promise<RoundStart> {
    const history = await this.history(gameId);
    const last: SessionResult | undefined = history.at(-1);
    return {
      level: this.strategies[gameId].levelFor(history, now),
      showIntro: !last || now.getTime() - Date.parse(last.startedAt) > INTRO_AFTER_DAYS * DAY_MS,
    };
  }

  /** A 2 éves szerep mozdulata (szint helyett). A két közös játékban ugyanaz a készség, közös előzménnyel. */
  async gesture(): Promise<Gesture> {
    const rounds = await Promise.all([this.history('peek-reveal'), this.history('harvest-shake')]);
    return new GestureProgression().next(
      rounds.flat().sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
    );
  }

  /** Egy kör lezárása: a szintlépés megjelölése és a mentés. Hibát nem dob. */
  async complete(results: readonly GameResult[]): Promise<void> {
    try {
      const marked: GameResult[] = [];
      for (const r of results) marked.push(await this.markLevelUp(r));
      await this.sessions.addAll(marked);
    } catch (err) {
      console.error('A kör mentése nem sikerült', err);
    }
  }

  /** A mai körök a szülői felületnek. */
  today(now = new Date()): Promise<StoredSession[]> {
    return this.sessions.since(startOfLocalDay(now));
  }

  private async markLevelUp(r: GameResult): Promise<GameResult> {
    switch (r.gameId) {
      case 'statue':
        return { ...r, levelUp: await this.reachesNext('statue', r) };
      case 'path':
        return { ...r, levelUp: await this.reachesNext('path', r) };
      case 'harvest-sort':
        return { ...r, levelUp: await this.reachesNext('harvest-sort', r) };
      default:
        return r;
    }
  }

  private async reachesNext<G extends LeveledGame>(gameId: G, r: ResultOf<G>): Promise<boolean> {
    const history = [...(await this.history(gameId)), r];
    const { level }: SessionResult = r;
    return this.strategies[gameId].next(level, history) > level;
  }

  private async history<G extends GameResult['gameId']>(gameId: G): Promise<ResultOf<G>[]> {
    try {
      return await this.sessions.history(gameId, HISTORY_LIMIT);
    } catch (err) {
      console.error('Az előzmények nem olvashatók', err);
      return [];
    }
  }
}
