import { Routes } from '@angular/router';
import { gameGuard, installGuideGuard, standaloneGuard, startedGuard } from './shell/guards';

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
    path: 'otthon',
    canActivate: [standaloneGuard, startedGuard],
    loadComponent: () => import('./shell/pages/home-page').then((m) => m.HomePage),
  },
  {
    path: 'szulo',
    canActivate: [standaloneGuard],
    loadComponent: () => import('./shell/pages/parent-page').then((m) => m.ParentPage),
  },
  {
    path: 'jatek/:slug',
    canActivate: [standaloneGuard, startedGuard, gameGuard],
    loadComponent: () => import('./shell/pages/game-page').then((m) => m.GamePage),
  },
  { path: '**', redirectTo: '' },
];
