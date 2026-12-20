import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { PlatformService } from '../../core/platform/platform.service';
import {
  AVATARS,
  AgeBand,
  AvatarId,
  PROFILE_COLORS,
  PlayerProfile,
  ProfileColor,
  SessionResult,
} from '../../domain/model';
import { praiseFor } from '../../domain/parent/praise';
import { playedMinutes, startOfLocalDay } from '../../domain/parent/session-timer';
import { BackupService } from '../../services/backup.service';
import { ProfileService } from '../../services/profile.service';
import { SessionService } from '../../services/session.service';
import { SettingsService } from '../../services/settings.service';
import { Avatar } from '../ui/avatar';

const AGE_LABEL: Record<AgeBand, string> = { toddler: '2–3 éves', preschool: '4–5 éves' };
const LIMITS = [5, 10, 15, 20];

/**
 * Szülői felület (kapu mögött). Pontszám és grafikon helyett gyerekenként egy dicsérő mondat,
 * a mai játékidő, a beállítások és a mentés. Itt van szöveg, mert a szülőnek szól.
 */
@Component({
  selector: 'app-parent-page',
  imports: [Avatar, RouterLink],
  host: { class: 'jk-scroll' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <a routerLink="/otthon" class="back">← Vissza a gyerekekhez</a>
      <h1>Szülői felület</h1>
    </header>

    @if (updateReady()) {
      <section class="notice">
        Új verzió érhető el.
        <button type="button" (click)="applyUpdate()">Frissítés most</button>
      </section>
    }

    <section>
      <h2>Ma</h2>
      <p>Mai játékidő: {{ todayMin() }} perc</p>
      @for (p of profiles.profiles(); track p.id) {
        <p class="praise">
          <span class="mini"><app-avatar [avatar]="p.avatar" [color]="p.color" /></span>
          {{ praise(p.id) }}
        </p>
      }
    </section>

    <section>
      <h2>Gyerekek</h2>
      @for (p of profiles.profiles(); track p.id) {
        <div class="row">
          <span class="mini"><app-avatar [avatar]="p.avatar" [color]="p.color" /></span>
          <span>{{ ageLabel[p.ageBand] }}</span>
          <button type="button" (click)="edit(p)">Szerkesztés</button>
          <button type="button" class="quiet" (click)="remove(p)">Törlés</button>
        </div>
      } @empty {
        <p>Még nincs profil. Készítsetek egyet mindkét gyereknek.</p>
      }

      <form class="editor" (submit)="$event.preventDefault(); save()">
        <h3>{{ editing() ? 'Profil szerkesztése' : 'Új profil' }}</h3>
        <div class="pick" role="radiogroup" aria-label="Avatár">
          @for (a of avatars; track a) {
            <button
              type="button"
              class="choice"
              [class.on]="draftAvatar() === a"
              [attr.aria-checked]="draftAvatar() === a"
              role="radio"
              (click)="draftAvatar.set(a)"
            >
              <app-avatar [avatar]="a" [color]="draftColor()" />
            </button>
          }
        </div>
        <div class="pick" role="radiogroup" aria-label="Szín">
          @for (c of colors; track c) {
            <button
              type="button"
              class="swatch"
              [style.background]="c"
              [class.on]="draftColor() === c"
              role="radio"
              [attr.aria-checked]="draftColor() === c"
              [attr.aria-label]="c"
              (click)="draftColor.set(c)"
            ></button>
          }
        </div>
        <div class="pick" role="radiogroup" aria-label="Korosztály">
          @for (b of bands; track b) {
            <button
              type="button"
              [class.on]="draftAge() === b"
              role="radio"
              [attr.aria-checked]="draftAge() === b"
              (click)="draftAge.set(b)"
            >
              {{ ageLabel[b] }}
            </button>
          }
        </div>
        <p class="hint">
          Nevet nem kérünk: a gyerek az avatárjáról és a színéről ismeri fel magát.
        </p>
        <button type="submit" class="primary">{{ editing() ? 'Mentés' : 'Hozzáadás' }}</button>
        @if (editing()) {
          <button type="button" class="quiet" (click)="resetDraft()">Mégse</button>
        }
      </form>
    </section>

    <section>
      <h2>Beállítások</h2>
      <label class="row">
        <input
          type="checkbox"
          [checked]="settings.settings().soundEnabled"
          (change)="setSound($any($event.target).checked)"
        />
        Hangok
      </label>
      <div class="row">
        Egy alkalom hossza (a lemenő nap ehhez igazodik):
        @for (m of limits; track m) {
          <button
            type="button"
            [class.on]="settings.settings().sessionLimitMin === m"
            (click)="setLimit(m)"
          >
            {{ m }} perc
          </button>
        }
      </div>
    </section>

    <section>
      <h2>Adatok</h2>
      <p>
        Minden adat csak ezen az iPaden van.
        @if (persisted() === true) {
          A böngésző tartósan megőrzi.
        } @else if (persisted() === false) {
          A böngésző tárhelyhiánykor törölheti: érdemes időnként menteni.
        }
      </p>
      <div class="row">
        <button type="button" (click)="exportData()">Mentés fájlba</button>
        <label class="file">
          Visszatöltés fájlból
          <input type="file" accept="application/json,.json" (change)="importData($event)" />
        </label>
      </div>
      @if (message(); as m) {
        <p class="message">{{ m }}</p>
      }
    </section>

    <section>
      <a routerLink="/jatszoter">Érintésteszt (játszótér)</a>
    </section>
  `,
  styles: `
    :host {
      padding: max(24px, env(safe-area-inset-top)) max(16px, calc((100% - 760px) / 2))
        max(48px, env(safe-area-inset-bottom));
      color: #3d4a3a;
      font-size: 18px;
    }
    header {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    h1 {
      margin: 0;
    }
    section {
      background: #fffdf8;
      border-radius: 20px;
      padding: 16px 20px;
      margin-top: 16px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 20px;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin: 8px 0;
    }
    .mini {
      display: inline-block;
      width: 44px;
      height: 44px;
      flex: none;
    }
    .praise {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    button,
    .file {
      font: inherit;
      padding: 10px 16px;
      border-radius: 12px;
      border: 0;
      background: #e8e3d6;
      color: inherit;
      min-height: 44px;
    }
    button.on {
      background: #7fa56b;
      color: white;
    }
    button.primary {
      background: #7fa56b;
      color: white;
    }
    button.quiet {
      background: transparent;
      text-decoration: underline;
    }
    .file {
      display: inline-flex;
      align-items: center;
      box-sizing: border-box;
    }
    .file input {
      display: none;
    }
    .pick {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin: 10px 0;
    }
    .choice {
      width: 72px;
      height: 72px;
      padding: 6px;
      background: #f4f1ea;
    }
    .choice.on {
      outline: 4px solid #7fa56b;
      background: #f4f1ea;
    }
    .swatch {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      padding: 0;
    }
    .swatch.on {
      outline: 4px solid #3d4a3a;
    }
    .hint,
    .message {
      color: #6b6658;
    }
    .notice {
      background: #e3eef7;
    }
    a {
      color: #4f7a3f;
    }
  `,
})
export class ParentPage {
  protected readonly profiles = inject(ProfileService);
  protected readonly settings = inject(SettingsService);
  private readonly sessions = inject(SessionService);
  private readonly backup = inject(BackupService);
  private readonly platform = inject(PlatformService);
  private readonly sw = inject(SwUpdate);

  protected readonly avatars = AVATARS;
  protected readonly colors = PROFILE_COLORS;
  protected readonly bands: readonly AgeBand[] = ['toddler', 'preschool'];
  protected readonly ageLabel = AGE_LABEL;
  protected readonly limits = LIMITS;

  protected readonly today = signal<readonly SessionResult[]>([]);
  protected readonly todayMin = computed(() => playedMinutes(this.today()));
  protected readonly persisted = signal<boolean | null>(null);
  protected readonly updateReady = signal(false);
  protected readonly message = signal<string | null>(null);

  protected readonly editing = signal<PlayerProfile | null>(null);
  protected readonly draftAvatar = signal<AvatarId>('bunny');
  protected readonly draftColor = signal<ProfileColor>(PROFILE_COLORS[0]);
  protected readonly draftAge = signal<AgeBand>('preschool');

  constructor() {
    void this.refreshToday();
    void this.platform.requestPersistentStorage().then((p) => this.persisted.set(p));
    if (this.sw.isEnabled) {
      const sub = this.sw.versionUpdates.subscribe((e) => {
        if (e.type === 'VERSION_READY') this.updateReady.set(true);
      });
      inject(DestroyRef).onDestroy(() => sub.unsubscribe());
      void this.sw.checkForUpdate().catch(() => undefined);
    }
  }

  protected praise(playerId: string): string {
    return praiseFor(this.today().filter((s) => s.playerId === playerId));
  }

  protected edit(p: PlayerProfile): void {
    this.editing.set(p);
    this.draftAvatar.set(p.avatar);
    this.draftColor.set(p.color);
    this.draftAge.set(p.ageBand);
  }

  protected resetDraft(): void {
    this.editing.set(null);
    this.draftAvatar.set('bunny');
    this.draftColor.set(PROFILE_COLORS[0]);
    this.draftAge.set('preschool');
  }

  protected async save(): Promise<void> {
    const data = { avatar: this.draftAvatar(), color: this.draftColor(), ageBand: this.draftAge() };
    const current = this.editing();
    if (current) await this.profiles.update({ ...current, ...data });
    else await this.profiles.create(data);
    this.resetDraft();
  }

  protected async remove(p: PlayerProfile): Promise<void> {
    if (!confirm('Biztosan törlöd ezt a profilt és a köreit? A kert elemei megmaradnak.')) return;
    await this.profiles.remove(p.id);
    if (this.editing()?.id === p.id) this.resetDraft();
    await this.refreshToday();
  }

  protected setSound(on: boolean): Promise<void> {
    return this.settings.set('soundEnabled', on);
  }

  protected setLimit(min: number): Promise<void> {
    return this.settings.set('sessionLimitMin', min);
  }

  protected async exportData(): Promise<void> {
    const r = await this.backup.share();
    this.message.set(
      r === 'shared' ? 'Mentés elküldve.' : r === 'downloaded' ? 'Mentés letöltve.' : null,
    );
  }

  protected async importData(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!confirm('A visszatöltés minden mostani adatot lecserél. Folytatod?')) return;
    const r = await this.backup.importFile(file);
    this.message.set(
      r.ok ? 'Visszatöltve.' : `A fájl nem tölthető be: ${r.errors.slice(0, 3).join('; ')}`,
    );
    await this.refreshToday();
  }

  protected async applyUpdate(): Promise<void> {
    await this.sw.activateUpdate();
    location.reload();
  }

  private async refreshToday(): Promise<void> {
    this.today.set(await this.sessions.since(startOfLocalDay(new Date())));
  }
}
