import { Injectable, inject } from '@angular/core';
import { SESSION_REPOSITORY } from '../data/tokens';
import { DifficultyStrategy } from '../domain/difficulty/difficulty';
import { PathDifficulty } from '../domain/difficulty/path-difficulty';
import { StatueDifficulty } from '../domain/difficulty/statue-difficulty';
import { GameId, SessionResult } from '../domain/model';

/** Ennyi kör elég a döntéshez (2 kör a szintlépéshez, plusz tartalék). */
const HISTORY_LIMIT = 10;

/**
 * Játékonkénti nehézségi stratégiák egy helyen. Stratégia nélküli játék (pl. a játszótér)
 * mindig az 1. szinten fut. A 2 évesnek szint helyett mozdulat-progresszió lesz (GestureProgression).
 */
@Injectable({ providedIn: 'root' })
export class DifficultyService {
  private readonly sessions = inject(SESSION_REPOSITORY);
  private readonly strategies: Partial<Record<GameId, DifficultyStrategy>> = {
    statue: new StatueDifficulty() as unknown as DifficultyStrategy,
    path: new PathDifficulty() as unknown as DifficultyStrategy,
  };

  async startLevel(playerId: string, gameId: GameId): Promise<number> {
    const strategy = this.strategies[gameId];
    return strategy ? strategy.start(await this.history(playerId, gameId)) : 1;
  }

  async nextLevel(playerId: string, gameId: GameId, current: number): Promise<number> {
    const strategy = this.strategies[gameId];
    return strategy ? strategy.next(current, await this.history(playerId, gameId)) : current;
  }

  /** A most lezárt kört is figyelembe veszi (még nincs elmentve): ebből lesz a `levelUp`. */
  async nextLevelWith(playerId: string, gameId: GameId, latest: SessionResult): Promise<number> {
    const strategy = this.strategies[gameId];
    if (!strategy) return latest.level;
    return strategy.next(latest.level, [...(await this.history(playerId, gameId)), latest]);
  }

  private history(playerId: string, gameId: GameId): Promise<SessionResult[]> {
    return this.sessions.history(playerId, gameId, HISTORY_LIMIT);
  }
}
