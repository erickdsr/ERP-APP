import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { OrdersPage } from './features/orders/orders.page';
import { RegistrationsPage } from './features/registrations/registrations.page';

describe('Paginação das listagens', () => {
  function render(
    path: string,
    component: import('@angular/core').Type<unknown> = RegistrationsPage,
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { user: () => ({ role: 'ROLE_MANAGER' }) } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { routeConfig: { path }, queryParamMap: convertToParamMap({}) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    return { fixture, root, http };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('navega nas compras', () => navigate(render('compras', OrdersPage), 'purchases'));
  it('navega nas vendas', () => navigate(render('vendas', OrdersPage), 'sales'));
  function navigate({ fixture, root, http }: ReturnType<typeof render>, endpoint: string) {
    const records = Array.from({ length: 21 }, (_, i) => ({
      id: i + 1,
      name: 'Registro ' + (i + 1),
      status: endpoint === 'sales' || endpoint === 'purchases' ? 'PENDENTE' : true,
      createdAt: '2026-01-01T00:00:00Z',
      total: 10,
      active: true,
    }));
    function respond(number: number) {
      const req = http.expectOne((r) => r.url === '/api/' + endpoint);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('page')).toBe(String(number));
      expect(req.request.params.get('size')).toBe('20');
      expect(req.request.params.get('sort')).toBe(
        endpoint === 'products'
          ? 'name,asc'
          : ['purchases', 'sales'].includes(endpoint)
            ? 'createdAt,id,desc'
            : 'id,asc',
      );
      if (endpoint === 'sales') expect(req.request.params.has('includeInactive')).toBe(false);
      if (endpoint === 'purchases') expect(req.request.params.get('includeInactive')).toBe('false');
      req.flush({
        number,
        size: 20,
        totalPages: 2,
        totalElements: 21,
        content: records.slice(number * 20, number * 20 + 20),
      });
      fixture.detectChanges();
      expect(root.querySelectorAll('tbody tr')).toHaveLength(number === 0 ? 20 : 1);
      const footer = root.querySelector('app-page-footer')!;
      expect(footer.textContent).toContain('Página ' + (number + 1) + ' de 2');
      expect(footer.textContent).toContain('21 registros');
      const [prev, next] = Array.from(footer.querySelectorAll('button'));
      expect(prev.disabled).toBe(number === 0);
      expect(next.disabled).toBe(number === 1);
      return { prev, next };
    }
    respond(0).next.click();
    fixture.detectChanges();
    respond(1).prev.click();
    fixture.detectChanges();
    respond(0);
  }

  for (const [path, endpoint] of [
    ['produtos', 'products'],
    ['clientes', 'clients'],
    ['fornecedores', 'suppliers'],
    ['funcionarios', 'employees'],
  ]) {
    it('navega nos cadastros de ' + path, () => {
      const view = render(path);
      if (path === 'clientes') {
        view.http.expectOne((r) => r.url === '/api/clients/summary').flush({});
        view.http.expectOne((r) => r.url === '/api/clients/filter-options/cities').flush([]);
      }
      navigate(view, endpoint);
    });
  }
  it('mantém categorias como lista simples', () => {
    const { http, root, fixture } = render('categorias');
    const req = http.expectOne((r) => r.url === '/api/categories');
    expect(req.request.params.has('page')).toBe(false);
    req.flush([{ id: 1, name: 'Peças', status: true }]);
    fixture.detectChanges();
    expect(root.textContent).toContain('Peças');
    expect(root.querySelector('app-page-footer')).toBeNull();
  });
});
