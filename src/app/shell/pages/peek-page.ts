import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SeededRng } from '../../core/rng';
import { GameHost, HostedGame } from '../../core/game/game-host';
import { SessionResult } from '../../domain/model';
import { GestureProgression } from '../../domain/peek/gesture-progression';
import { PeekFeedCoop } from '../../domain/peek/peek-feed.coop';
import { PeekRevealerResult } from '../../domain/peek/peek.types';
import { STATUE_LEVELS } from '../../domain/statue/statue.types';
import { PeekResponderGame } from '../../games/peek/peek-responder.game';
import { PeekRevealerGame } from '../../games/peek/peek-revealer.game';
import { DifficultyService } from '../../services/difficulty.service';
import { ProfileService } from '../../services/profile.service';
import { SessionService } from '../../services/session.service';

/**
 * Kukucs-Etetés: bal oldal a húg (felfedő), jobb oldal a báty (Szobor-szabály).
 * A báty a saját Szobor-szintjén játszik, a húg mozdulata a GestureProgressionből jön.
 */
@Component({
  selector: 'app-peek-page',
  imports: [GameHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (games(); as g) {
      <app-game-host [games]="g" (finished)="finish($event)" />
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }
  `,
})
export class PeekPage implements OnInit {
  protected readonly games = signal<readonly HostedGame[] | null>(null);
  private readonly profiles = inject(ProfileService);
  private readonly difficulty = inject(DifficultyService);
  private readonly sessions = inject(SessionService);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    const girl = this.profiles.byAge('toddler')[0];
    const boy = this.profiles.byAge('preschool')[0];
    if (!girl || !boy) return void this.router.navigateByUrl('/otthon');

    const [boyLevel, girlHistory] = await Promise.all([
      this.difficulty.startLevel(boy.id, 'statue'),
      this.sessions.history(girl.id, 'peek-feed'),
    ]);
    const gesture = new GestureProgression().next(girlHistory as PeekRevealerResult[]);
    const coop = new PeekFeedCoop(STATUE_LEVELS[boyLevel - 1]!, new SeededRng());
    this.games.set([
      { module: new PeekRevealerGame(coop), level: { gesture }, player: girl },
      { module: new PeekResponderGame(coop), level: { level: boyLevel }, player: boy },
    ]);
  }

  protected async finish(results: SessionResult[]): Promise<void> {
    await this.sessions.completeRound(results);
    await this.router.navigateByUrl('/kert');
  }
}
