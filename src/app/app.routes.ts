import { Routes } from '@angular/router';
import { installGuideGuard, standaloneGuard, startedGuard } from './shell/guards';

export const routes: Routes = [
  {
    path: '',
    canActivate: [standaloneGuard],
    loadComponent: () => import('./shell/start').then((m) => m.Start),
  },
  {
    path: 'telepites',
    canActivate: [installGuideGuard],
    loadComponent: () => import('./shell/install-guide').then((m) => m.InstallGuide),
  },
  {
    path: 'jatszoter',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/playground-page').then((m) => m.PlaygroundPage),
  },
  {
    path: 'otthon',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/home-page').then((m) => m.HomePage),
  },
  {
    path: 'kert',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/garden-page').then((m) => m.GardenPage),
  },
  {
    path: 'szulo',
    canActivate: [standaloneGuard],
    loadComponent: () => import('./shell/pages/parent-page').then((m) => m.ParentPage),
  },
  {
    path: 'jatek/szobor/:playerId',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/statue-page').then((m) => m.StatuePage),
  },
  {
    path: 'jatek/utvonal/:playerId',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/path-page').then((m) => m.PathPage),
  },
  {
    path: 'jatek/kukucs',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/peek-page').then((m) => m.PeekPage),
  },
  { path: '**', redirectTo: '' },
];
