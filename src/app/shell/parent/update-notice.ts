import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

/** Jelzi, ha új verzió töltődött le, és egy gombbal átvált rá. */
@Component({
  selector: 'app-update-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ready()) {
      <section class="jk-card">
        Új verzió érhető el.
        <button type="button" class="jk-btn primary" (click)="apply()">Frissítés most</button>
      </section>
    }
  `,
})
export class UpdateNotice {
  private readonly sw = inject(SwUpdate);
  protected readonly ready = signal(false);

  constructor() {
    if (!this.sw.isEnabled) return;
    const sub = this.sw.versionUpdates.subscribe((e) => {
      if (e.type === 'VERSION_READY') this.ready.set(true);
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
    void this.sw.checkForUpdate().catch(() => undefined);
  }

  protected async apply(): Promise<void> {
    await this.sw.activateUpdate();
    location.reload();
  }
}
