import { HarvestShakerResult, HarvestSorterResult } from './harvest/harvest.types';
import { GameId, SessionResult } from './model';
import { PathResult } from './path/path.types';
import { PeekResponderResult, PeekRevealerResult } from './peek/peek.types';
import { StatueResult } from './statue/statue.types';

/** Minden játék eredménye, a `gameId` szerint megkülönböztetve. Új játék = új tag itt. */
export type GameResult =
  | StatueResult
  | PathResult
  | PeekRevealerResult
  | PeekResponderResult
  | HarvestShakerResult
  | HarvestSorterResult;
export type ResultOf<G extends GameId> = Extract<GameResult, { readonly gameId: G }> &
  SessionResult;

/** Mentett kör. */
export type StoredSession<G extends GameId = GameId> = ResultOf<G> & { readonly id?: number };
