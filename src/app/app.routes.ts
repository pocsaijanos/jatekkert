import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./hello/hello').then((m) => m.Hello) },
  { path: '**', redirectTo: '' },
];
