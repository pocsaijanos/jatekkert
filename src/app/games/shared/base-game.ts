import { Unsubscribe } from '../../core/event-bus';
import { GameContext, GameModule } from '../../core/game/game.types';
import { RoundTiming } from '../../domain/model';
import { GameResult } from '../../domain/results';

/**
 * A játékmodulok közös életciklusa: időmérés, feliratkozások kezelése, lezárás. A konkrét játék az
 * `onStart`-ban köti össze a szabályait a jelenetével, a `result`-ban adja vissza a mérést.
 */
export abstract class BaseGame<TResult extends GameResult> implements GameModule<TResult> {
  abstract readonly id: TResult['gameId'];

  protected ctx!: GameContext;
  private subs: Unsubscribe[] = [];
  private startedMs = 0;
  private startedAt = '';

  protected abstract onStart(): void;
  protected abstract result(timing: RoundTiming): TResult;

  start(ctx: GameContext): void {
    this.ctx = ctx;
    this.startedMs = ctx.clock.now();
    this.startedAt = new Date().toISOString();
    this.onStart();
  }

  pause(): void {
    /* alapból nincs teendő: a képkockák állnak, minden játékidő a dt-ből számol */
  }

  resume(): void {
    /* lásd pause() */
  }

  stop(): TResult {
    this.subs.forEach((off) => off());
    this.subs = [];
    return this.result({
      startedAt: this.startedAt,
      durationMs: Math.round(this.ctx.clock.now() - this.startedMs),
    });
  }

  /** A megadott feliratkozások a kör végén maguktól megszűnnek. */
  protected listen(...subs: Unsubscribe[]): void {
    this.subs.push(...subs);
  }
}
