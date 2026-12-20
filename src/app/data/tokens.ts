import {
  EnvironmentProviders,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';
import {
  ProfileRepository,
  SessionRepository,
  SettingsRepository,
  SnapshotStore,
  WorldRepository,
} from '../domain/repositories';
import { JatekkertDb } from './db';
import {
  DexieProfileRepository,
  DexieSessionRepository,
  DexieSettingsRepository,
  DexieSnapshotStore,
  DexieWorldRepository,
} from './dexie-repositories';

export const PROFILE_REPOSITORY = new InjectionToken<ProfileRepository>('ProfileRepository');
export const SESSION_REPOSITORY = new InjectionToken<SessionRepository>('SessionRepository');
export const WORLD_REPOSITORY = new InjectionToken<WorldRepository>('WorldRepository');
export const SETTINGS_REPOSITORY = new InjectionToken<SettingsRepository>('SettingsRepository');
export const SNAPSHOT_STORE = new InjectionToken<SnapshotStore>('SnapshotStore');

const DB = new InjectionToken<JatekkertDb>('JatekkertDb');

/** v1: IndexedDB (Dexie). Egy másik tároló csak ezt a providerlistát cseréli, a domain nem változik. */
export function provideDexieData(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: DB, useFactory: () => new JatekkertDb() },
    { provide: PROFILE_REPOSITORY, useFactory: () => new DexieProfileRepository(inject(DB)) },
    { provide: SESSION_REPOSITORY, useFactory: () => new DexieSessionRepository(inject(DB)) },
    { provide: WORLD_REPOSITORY, useFactory: () => new DexieWorldRepository(inject(DB)) },
    { provide: SETTINGS_REPOSITORY, useFactory: () => new DexieSettingsRepository(inject(DB)) },
    { provide: SNAPSHOT_STORE, useFactory: () => new DexieSnapshotStore(inject(DB)) },
  ]);
}
