import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { GameHost } from '../../core/game/game-host';
import { GameModule } from '../../core/game/game.types';
import { GameResult } from '../../domain/results';
import { RoundService } from '../../services/round.service';
import { GameSlug } from '../game-catalog';
import { GAME_FACTORIES } from '../game-factory';

/** Bármelyik játék egy köre: indítás a katalógus szerint, a végén mentés, majd vissza az otthonba. */
@Component({
  selector: 'app-game-page',
  imports: [GameHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (games(); as g) {
      <app-game-host [games]="g" (finished)="finish($event)" (quit)="home()" />
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }
  `,
})
export class GamePage implements OnInit {
  /** Az útvonal paramétere; a `gameGuard` csak ismert játékot enged be. */
  readonly slug = input.required<GameSlug>();

  protected readonly games = signal<readonly GameModule[] | null>(null);
  private readonly rounds = inject(RoundService);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    this.games.set(await GAME_FACTORIES[this.slug()](this.rounds));
  }

  protected async finish(results: GameResult[]): Promise<void> {
    await this.rounds.complete(results);
    this.home();
  }

  protected home(): void {
    void this.router.navigateByUrl('/otthon');
  }
}
