import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';
import { registrations } from '../../features/registrations/registration.config';
import { moduleRoutes, workspaceModules } from '../../workspace.routes';
import { authGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { roleOptions, roles } from './permissions';

describe('Permissões do workspace', () => {
  for (const [role, paths] of [
    [
      roles.manager,
      'vendas compras estoque produtos clientes fornecedores categorias funcionarios',
    ],
    [roles.sales, 'vendas produtos clientes'],
    [roles.stock, 'compras estoque produtos fornecedores categorias'],
    [roles.buyer, 'compras estoque produtos fornecedores'],
    [roles.financial, ''],
  ] as const) {
    it(`sincroniza menu e guarda de rotas para ${role}`, () => {
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthService, useValue: { currentSession: () => ({ user: { role } }) } },
        ],
      });
      expect(
        workspaceModules
          .filter((m) => m.roles.includes(role))
          .map((m) => m.path)
          .join(' '),
      ).toBe(paths);
      for (const route of moduleRoutes) {
        const result = TestBed.runInInjectionContext(() =>
          authGuard({ data: route.data } as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
        );
        if (paths.split(' ').includes(route.path!)) expect(result).toBe(true);
        else {
          expect(result).toBeInstanceOf(UrlTree);
          expect(result.toString()).toBe('/acesso-negado');
        }
      }
    });
  }

  it('separa criação de produtos das demais operações do estoque', () => {
    expect(registrations['produtos'].createRoles).toEqual([roles.manager]);
    expect(registrations['produtos'].writeRoles).toEqual([roles.manager, roles.stock]);
    expect(registrations['funcionarios'].writeRoles).toEqual([roles.manager]);
    expect(registrations['categorias'].writeRoles).toEqual([roles.manager]);
    expect(roleOptions.map((option) => 'ROLE_' + option.value).sort()).toEqual(
      Object.values(roles).sort(),
    );
  });
});
