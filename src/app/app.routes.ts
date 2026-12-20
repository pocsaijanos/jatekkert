import { Routes } from '@angular/router';
import { standaloneGuard, startedGuard } from './shell/guards';

export const routes: Routes = [
  {
    path: '',
    canActivate: [standaloneGuard],
    loadComponent: () => import('./shell/start').then((m) => m.Start),
  },
  {
    path: 'telepites',
    loadComponent: () => import('./shell/install-guide').then((m) => m.InstallGuide),
  },
  {
    path: 'jatszoter',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/playground-page').then((m) => m.PlaygroundPage),
  },
  {
    path: 'jatek/szobor/:playerId',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/statue-page').then((m) => m.StatuePage),
  },
  {
    path: 'jatek/kukucs',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/peek-page').then((m) => m.PeekPage),
  },
  { path: '**', redirectTo: '' },
];
