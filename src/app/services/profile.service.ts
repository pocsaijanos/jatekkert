import { Injectable, computed, inject, signal } from '@angular/core';
import { ID_GENERATOR } from '../core/id';
import { PROFILE_REPOSITORY } from '../data/tokens';
import { AgeBand, AvatarId, PlayerProfile, ProfileColor } from '../domain/model';

export interface NewProfile {
  readonly avatar: AvatarId;
  readonly color: ProfileColor;
  readonly ageBand: AgeBand;
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly repo = inject(PROFILE_REPOSITORY);
  private readonly newId = inject(ID_GENERATOR);
  private readonly _profiles = signal<readonly PlayerProfile[]>([]);

  readonly profiles = this._profiles.asReadonly();
  /** A közös játékhoz kell egy-egy profil mindkét korosztályból (bal: toddler, jobb: preschool). */
  readonly coopReady = computed(() => {
    const bands = new Set(this._profiles().map((p) => p.ageBand));
    return bands.has('toddler') && bands.has('preschool');
  });

  async load(): Promise<void> {
    this._profiles.set(await this.repo.list());
  }

  byAge(ageBand: AgeBand): readonly PlayerProfile[] {
    return this._profiles().filter((p) => p.ageBand === ageBand);
  }

  async create(data: NewProfile): Promise<PlayerProfile> {
    const profile: PlayerProfile = {
      ...data,
      id: this.newId(),
      createdAt: new Date().toISOString(),
    };
    await this.repo.put(profile);
    await this.load();
    return profile;
  }

  async update(profile: PlayerProfile): Promise<void> {
    await this.repo.put(profile);
    await this.load();
  }

  /** A profil köreit is törli. A világ elemei maradnak: a közös kert közös emlék. */
  async remove(id: string): Promise<void> {
    await this.repo.remove(id);
    await this.load();
  }
}
