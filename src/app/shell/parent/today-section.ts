import { ChangeDetectionStrategy, Component, computed, inject, resource } from '@angular/core';
import { GameId } from '../../domain/model';
import { praises } from '../../domain/parent/praise';
import { playedMinutes } from '../../domain/parent/session-timer';
import { RoundService } from '../../services/round.service';

const TITLE: Readonly<Record<GameId, string>> = {
  statue: 'Szobor',
  path: 'Útvonal',
  'peek-reveal': 'Kukucs-Etetés, bal oldal',
  'peek-respond': 'Kukucs-Etetés, jobb oldal',
  'harvest-shake': 'Almaszüret, bal oldal',
  'harvest-sort': 'Almaszüret, jobb oldal',
};

/** A mai játékidő, és játékonként egy mondat, amivel dicsérni lehet. Pontszám nincs. */
@Component({
  selector: 'app-today-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="jk-card">
      <h2>Ma</h2>
      <p>Mai játékidő: {{ minutes() }} perc</p>
      @for (p of praise(); track p.gameId) {
        <p>
          <strong>{{ title[p.gameId] }}:</strong> {{ p.text }}
        </p>
      } @empty {
        <p>Ma még nem játszottak végig kört.</p>
      }
    </section>
  `,
})
export class TodaySection {
  private readonly rounds = inject(RoundService);
  private readonly today = resource({ loader: () => this.rounds.today() });

  protected readonly title = TITLE;
  private readonly sessions = computed(() => (this.today.hasValue() ? this.today.value() : []));
  protected readonly minutes = computed(() => playedMinutes(this.sessions()));
  protected readonly praise = computed(() => praises(this.sessions()));

  /** Visszatöltés után az adatok frissítése. */
  reload(): void {
    this.today.reload();
  }
}
