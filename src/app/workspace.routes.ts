import { Route } from '@angular/router';
import {
  productReadRoles,
  managementRoles,
  salesRoles,
  stockWriteRoles,
  supplyRoles,
} from './core/auth/permissions';

type WorkspaceSection = 'Operação' | 'Cadastros';

export interface WorkspaceModule {
  path: string;
  label: string;
  section: WorkspaceSection;
  description: string;
  roles: readonly string[];
  loadComponent: NonNullable<Route['loadComponent']>;
}

const loadRegistrations = () =>
  import('./features/registrations/registrations.page').then((page) => page.RegistrationsPage);

export const workspaceModules: readonly WorkspaceModule[] = [
  {
    path: 'vendas',
    label: 'Vendas',
    section: 'Operação',
    description: 'Registro, pagamentos e finalização de vendas.',
    roles: salesRoles,
    loadComponent: () => import('./features/orders/orders.page').then((page) => page.OrdersPage),
  },
  {
    path: 'compras',
    label: 'Compras',
    section: 'Operação',
    description: 'Registro de compras, recebimento e histórico de fornecedores.',
    roles: supplyRoles,
    loadComponent: () => import('./features/orders/orders.page').then((page) => page.OrdersPage),
  },
  {
    path: 'estoque',
    label: 'Estoque',
    section: 'Operação',
    description: 'Saldos, localização, níveis mínimos e movimentações.',
    roles: supplyRoles,
    loadComponent: () => import('./features/stock/stock.page').then((page) => page.StockPage),
  },
  {
    path: 'produtos',
    label: 'Produtos',
    section: 'Cadastros',
    description: 'Catálogo, referências de peças e preços.',
    roles: productReadRoles,
    loadComponent: loadRegistrations,
  },
  {
    path: 'clientes',
    label: 'Clientes',
    section: 'Cadastros',
    description: 'Cadastro, contatos e endereços de clientes.',
    roles: salesRoles,
    loadComponent: loadRegistrations,
  },
  {
    path: 'fornecedores',
    label: 'Fornecedores',
    section: 'Cadastros',
    description: 'Dados comerciais e contatos de fornecedores.',
    roles: supplyRoles,
    loadComponent: loadRegistrations,
  },
  {
    path: 'categorias',
    label: 'Categorias',
    section: 'Cadastros',
    description: 'Classificação dos produtos do catálogo.',
    roles: stockWriteRoles,
    loadComponent: loadRegistrations,
  },
  {
    path: 'funcionarios',
    label: 'Funcionários',
    section: 'Cadastros',
    description: 'Contas, perfis e situação de acesso.',
    roles: managementRoles,
    loadComponent: loadRegistrations,
  },
];

export const moduleRoutes: Route[] = workspaceModules.map((module) => ({
  path: module.path,
  title: `${module.label} | ERP`,
  data: { roles: module.roles },
  loadComponent: module.loadComponent,
}));
