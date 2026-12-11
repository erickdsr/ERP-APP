import { Route } from '@angular/router';

type WorkspaceSection = 'Operação' | 'Cadastros';

export interface WorkspaceModule {
  path: string;
  label: string;
  section: WorkspaceSection;
  description: string;
  roles: readonly string[];
  loadComponent: NonNullable<Route['loadComponent']>;
}

export const workspaceModules: readonly WorkspaceModule[] = [];

export const moduleRoutes: Route[] = workspaceModules.map((module) => ({
  path: module.path,
  title: `${module.label} | ERP`,
  data: { roles: module.roles },
  loadComponent: module.loadComponent,
}));
