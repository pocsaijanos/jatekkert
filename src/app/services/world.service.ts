import { Injectable, inject, signal } from '@angular/core';
import { WORLD_REPOSITORY } from '../data/tokens';
import { addPending, initialWorld, moveItem, placePending } from '../domain/world/world.logic';
import { PendingReward, WorldState, ZoneId } from '../domain/world/world.types';

/**
 * A világállapot egyetlen írója. Minden módosítás sorosítva fut (egy Promise-lánc), és a signal
 * csak sikeres mentés után frissül. Így a képernyő mindig a mentett állapotot mutatja, és két
 * gyors érintés nem írhatja felül egymás változását.
 */
@Injectable({ providedIn: 'root' })
export class WorldService {
  private readonly repo = inject(WORLD_REPOSITORY);
  private readonly _state = signal<WorldState>(initialWorld());
  private chain: Promise<unknown> = Promise.resolve();

  readonly state = this._state.asReadonly();

  load(): Promise<void> {
    return this.enqueue(async () => {
      this._state.set((await this.repo.load()) ?? initialWorld());
    });
  }

  /**
   * Jutalom felvétele. A `build` a sorosított szakaszon belül, a friss állapotból számol, mert a
   * változat a világ állapotától függ. Null esetén nincs változás.
   */
  addPendingFrom(
    build: (state: WorldState) => PendingReward | null,
  ): Promise<PendingReward | null> {
    return this.enqueue(async () => {
      const reward = build(this._state());
      if (reward) await this.commit(addPending(this._state(), reward));
      return reward;
    });
  }

  /** Lerakás. Ha nyílt új zóna, azt adja vissza (a UI ilyenkor ünnepel). */
  place(pendingId: string, zone: ZoneId, x: number, y: number): Promise<ZoneId | null> {
    return this.enqueue(async () => {
      const { state, unlocked } = placePending(
        this._state(),
        pendingId,
        zone,
        x,
        y,
        new Date().toISOString(),
      );
      await this.commit(state);
      return unlocked;
    });
  }

  move(itemId: string, x: number, y: number): Promise<void> {
    return this.enqueue(() => this.commit(moveItem(this._state(), itemId, x, y)));
  }

  private async commit(next: WorldState): Promise<void> {
    await this.repo.save(next);
    this._state.set(next);
  }

  private enqueue<T>(op: () => Promise<T>): Promise<T> {
    const run = this.chain.then(op);
    // A lánc egy hiba után is fut tovább; a hibát a hívó kapja meg.
    this.chain = run.catch(() => undefined);
    return run;
  }
}
