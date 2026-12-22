import { GameModule } from '../core/game/game.types';
import { SeededRng } from '../core/rng';
import { PeekFeedCoop } from '../domain/peek/peek-feed.coop';
import { STATUE_LEVELS } from '../domain/statue/statue.types';
import { RoundService } from '../services/round.service';
import { PathGame } from '../games/path/path.game';
import { PeekResponderGame } from '../games/peek/peek-responder.game';
import { PeekRevealerGame } from '../games/peek/peek-revealer.game';
import { StatueGame } from '../games/statue/statue.game';
import { GameSlug } from './game-catalog';

/** Egy kör moduljai: egyszemélyes játéknál egy, közös játéknál kettő (bal, jobb). */
type GameFactory = (rounds: RoundService) => Promise<readonly GameModule[]>;

export const GAME_FACTORIES: Readonly<Record<GameSlug, GameFactory>> = {
  szobor: async (rounds) => [new StatueGame(await rounds.start('statue'))],
  utvonal: async (rounds) => [new PathGame(await rounds.start('path'), new SeededRng())],
  // A válaszoló szerep a Szobor elért szintjén játszik.
  kukucs: async (rounds) => {
    const [{ level }, gesture] = await Promise.all([rounds.start('statue'), rounds.gesture()]);
    const coop = new PeekFeedCoop(STATUE_LEVELS[level - 1]!, new SeededRng());
    return [new PeekRevealerGame(coop, gesture), new PeekResponderGame(coop, level)];
  },
};
