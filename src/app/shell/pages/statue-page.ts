import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { GameHost, HostedGame } from '../../core/game/game-host';
import { SessionResult } from '../../domain/model';
import { StatueGame, StatueStart } from '../../games/statue/statue.game';
import { DifficultyService } from '../../services/difficulty.service';
import { ProfileService } from '../../services/profile.service';
import { SessionService } from '../../services/session.service';

/** Ennyi nap szünet után újra jön a bemutató és a gyakorlás. */
const INTRO_AFTER_DAYS = 7;

/** Szobor egy játékosnak: szint az előzményekből, a végén mentés, szintlépés, jutalom, majd a kert. */
@Component({
  selector: 'app-statue-page',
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
export class StatuePage implements OnInit {
  readonly playerId = input.required<string>();

  protected readonly games = signal<readonly HostedGame[] | null>(null);
  private readonly profiles = inject(ProfileService);
  private readonly difficulty = inject(DifficultyService);
  private readonly sessions = inject(SessionService);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    const player = this.profiles.profiles().find((p) => p.id === this.playerId());
    if (!player) return void this.router.navigateByUrl('/otthon');

    const [level, last] = await Promise.all([
      this.difficulty.startLevel(player.id, 'statue'),
      this.sessions.lastSession(player.id, 'statue'),
    ]);
    const showIntro =
      !last || Date.now() - Date.parse(last.startedAt) > INTRO_AFTER_DAYS * 86_400_000;
    const start: StatueStart = { level, showIntro };
    this.games.set([{ module: new StatueGame(), level: start, player }]);
  }

  protected async finish(results: SessionResult[]): Promise<void> {
    const r = results[0]!;
    const next = await this.difficulty.nextLevelWith(r.playerId, 'statue', r);
    await this.sessions.completeRound([{ ...r, levelUp: next > r.level }]);
    await this.router.navigateByUrl('/kert');
  }
}
