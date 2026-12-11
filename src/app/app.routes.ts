import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { moduleRoutes } from './workspace.routes';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar | ERP',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.page').then((page) => page.LoginPage),
  },
  {
    path: '',
    canActivateChild: [authGuard],
    loadComponent: () =>
      import('./layout/workspace.layout').then((layout) => layout.WorkspaceLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Área de trabalho | ERP',
        loadComponent: () => import('./features/home/home.page').then((page) => page.HomePage),
      },
      {
        path: 'configuracoes',
        title: 'Configurações | ERP',
        loadComponent: () =>
          import('./features/settings/settings.page').then((page) => page.SettingsPage),
      },
      {
        path: 'acesso-negado',
        title: 'Acesso negado | ERP',
        loadComponent: () =>
          import('./features/access-denied/access-denied.page').then(
            (page) => page.AccessDeniedPage,
          ),
      },
      ...moduleRoutes,
    ],
  },
  { path: '**', redirectTo: '' },
];
