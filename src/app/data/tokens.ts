import {
  EnvironmentProviders,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';
import { SessionRepository, SettingsRepository, SnapshotStore } from '../domain/repositories';
import { JatekkertDb } from './db';
import {
  DexieSessionRepository,
  DexieSettingsRepository,
  DexieSnapshotStore,
} from './dexie-repositories';

export const SESSION_REPOSITORY = new InjectionToken<SessionRepository>('SessionRepository');
export const SETTINGS_REPOSITORY = new InjectionToken<SettingsRepository>('SettingsRepository');
export const SNAPSHOT_STORE = new InjectionToken<SnapshotStore>('SnapshotStore');

const DB = new InjectionToken<JatekkertDb>('JatekkertDb');

/** IndexedDB (Dexie). Egy másik tároló csak ezt a providerlistát cseréli, a domain nem változik. */
export function provideDexieData(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: DB, useFactory: () => new JatekkertDb() },
    { provide: SESSION_REPOSITORY, useFactory: () => new DexieSessionRepository(inject(DB)) },
    { provide: SETTINGS_REPOSITORY, useFactory: () => new DexieSettingsRepository(inject(DB)) },
    { provide: SNAPSHOT_STORE, useFactory: () => new DexieSnapshotStore(inject(DB)) },
  ]);
}
