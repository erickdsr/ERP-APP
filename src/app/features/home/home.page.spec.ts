import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { HomePage } from './home.page';

describe('Indicadores da página inicial', () => {
  function render(role: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { user: () => ({ role }) } },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    return { fixture, root, http };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  for (const [role, clients, stock] of [
    [roles.manager, true, true],
    [roles.sales, true, false],
    [roles.buyer, false, true],
    [roles.stock, false, true],
  ] as const) {
    it('consulta e mostra apenas os indicadores permitidos para ' + role, () => {
      const { fixture, root, http } = render(role);
      if (clients)
        http
          .expectOne('/api/clients/summary')
          .flush({ totalCount: 10, activeCount: 7, inactiveCount: 3 });
      if (stock) {
        const req = http.expectOne((r) => r.url === '/api/stock/low');
        expect(req.request.params.get('page')).toBe('0');
        expect(req.request.params.get('size')).toBe('1');
        req.flush({ content: [{ id: 7 }], size: 1, number: 0, totalElements: 37, totalPages: 37 });
      }
      if (role === roles.manager) {
        const salesRequests = http.match((request) => request.url === '/api/sales');
        expect(salesRequests).toHaveLength(2);
        for (const request of salesRequests)
          request.flush({
            content: [],
            number: 0,
            size: 100,
            totalElements: 0,
            totalPages: 0,
          });
        http
          .expectOne((request) => request.url === '/api/purchases')
          .flush({
            content: [],
            number: 0,
            size: 100,
            totalElements: 0,
            totalPages: 0,
          });
      } else {
        http.expectNone((request) => request.url === '/api/sales');
        http.expectNone((request) => request.url === '/api/purchases');
      }
      fixture.detectChanges();
      expect(!!root.querySelector('app-monthly-sales-chart')).toBe(role === roles.manager);
      expect(!!root.querySelector('app-cash-flow-chart')).toBe(role === roles.manager);
      expect(root.querySelector('#modules-heading')).toBeNull();
      expect(Array.from(root.querySelectorAll('dd strong'), (el) => el.textContent)).toEqual([
        ...(clients ? ['3'] : []),
        ...(stock ? ['37'] : []),
      ]);
      expect(!!root.querySelector('a[href="/clientes?situacao=inativos"]')).toBe(clients);
      expect(!!root.querySelector('a[href="/estoque?visao=baixo"]')).toBe(stock);
    });
  }

  it('distingue erro de consulta de estoque sem itens abaixo do mínimo', () => {
    const { fixture, root, http } = render(roles.stock);
    http
      .expectOne((r) => r.url === '/api/stock/low')
      .flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(root.querySelector('[role=alert]')).not.toBeNull();
    expect(root.querySelector('dd strong')).toBeNull();
    root.querySelector<HTMLButtonElement>('dd button')!.click();
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/api/stock/low')
      .flush({ content: [], size: 1, number: 0, totalElements: 0, totalPages: 0 });
    fixture.detectChanges();
    expect(root.querySelector('dd strong')?.textContent).toBe('0');
  });
});
