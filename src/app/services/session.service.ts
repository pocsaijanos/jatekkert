import { Injectable, inject } from '@angular/core';
import { ID_GENERATOR } from '../core/id';
import { SESSION_REPOSITORY } from '../data/tokens';
import { SessionResult } from '../domain/model';
import { evaluateReward } from '../domain/reward/reward.logic';
import { REWARD_RULES } from '../domain/reward/reward.rules';
import { PendingReward } from '../domain/world/world.types';
import { WorldService } from './world.service';

export interface RoundOutcome {
  readonly sessionIds: readonly number[];
  readonly reward: PendingReward | null;
}

/**
 * A jutalmazás és a kör lezárása. A játékmodul a végén `SessionResult`-ot ad,
 * a host ezt adja át ide. A szabályok a `REWARD_RULES`-ban vannak, egy helyen.
 */
@Injectable({ providedIn: 'root' })
export class RewardService {
  private readonly world = inject(WorldService);
  private readonly newId = inject(ID_GENERATOR);

  /** A jutalmat a WorldService sorosított szakaszán belül értékeli ki (a változat a világ állapotától függ). */
  grantFor(results: readonly SessionResult[], sessionId: number): Promise<PendingReward | null> {
    return this.world.addPendingFrom((state) =>
      evaluateReward(REWARD_RULES, results, sessionId, state, this.newId),
    );
  }
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly sessions = inject(SESSION_REPOSITORY);
  private readonly rewards = inject(RewardService);

  /**
   * Egy kör lezárása: a körök mentése (közös játéknál játékosonként), majd a jutalom.
   * A mentés az elsődleges: ha a jutalom elbukik, a kör adatai akkor is megmaradnak.
   */
  /** Egy játékos egy játékának legutóbbi körei, időrendben. */
  history(playerId: string, gameId: SessionResult['gameId'], limit = 20): Promise<SessionResult[]> {
    return this.sessions.history(playerId, gameId, limit);
  }

  /** A `fromIso` óta indult körök (a szülői felület napi összesítőjéhez). */
  since(fromIso: string): Promise<SessionResult[]> {
    return this.sessions.since(fromIso);
  }

  /** Az utolsó mentett kör (a bemutató döntéséhez: első alkalom vagy hosszabb szünet). */
  async lastSession(
    playerId: string,
    gameId: SessionResult['gameId'],
  ): Promise<SessionResult | null> {
    return (await this.sessions.history(playerId, gameId, 1))[0] ?? null;
  }

  async completeRound(results: readonly SessionResult[]): Promise<RoundOutcome> {
    const sessionIds: number[] = [];
    for (const r of results) sessionIds.push(await this.sessions.add(r));
    const reward = sessionIds.length ? await this.rewards.grantFor(results, sessionIds[0]!) : null;
    return { sessionIds, reward };
  }
}
