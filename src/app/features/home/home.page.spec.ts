import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { HomePage } from './home.page';

describe('Área de trabalho', () => {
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

  for (const [role, salesRequests, purchaseRequests, registrations] of [
    [roles.manager, 4, 4, ['products', 'clients', 'employees', 'suppliers']],
    [roles.sales, 1, 0, ['products', 'clients']],
    [roles.buyer, 0, 1, ['products', 'suppliers']],
    [roles.stock, 0, 1, ['products', 'suppliers']],
  ] as const) {
    it(`mostra apenas os dados permitidos para ${role}`, () => {
      const { fixture, root, http } = render(role);
      for (const [path, expected] of [
        ['sales', salesRequests],
        ['purchases', purchaseRequests],
      ] as const) {
        const requests = http.match((request) => request.url === `/api/${path}`);
        expect(requests).toHaveLength(expected);
        for (const request of requests)
          request.flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0 });
      }
      for (const path of ['products', 'clients', 'employees', 'suppliers']) {
        const requests = http.match((request) => request.url === `/api/${path}`);
        expect(requests).toHaveLength(
          (registrations.some((registration) => registration === path) ? 1 : 0) +
            (role === roles.manager && path === 'products' ? 1 : 0),
        );
        for (const request of requests) {
          expect(request.request.params.get('includeInactive')).toBe('true');
          const size = Number(request.request.params.get('size'));
          if (path === 'products' && role === roles.manager) expect([1, 100]).toContain(size);
          else expect(size).toBe(1);
          request.flush({
            content: [],
            number: 0,
            size,
            totalElements: size === 1 ? 12 : 0,
            totalPages: size === 1 ? 12 : 0,
          });
        }
      }
      const stockRequests = http.match((request) => request.url === '/api/stock');
      expect(stockRequests).toHaveLength(role === roles.manager ? 1 : 0);
      for (const request of stockRequests) {
        request.flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0 });
      }
      fixture.detectChanges();
      expect(!!root.querySelector('app-monthly-sales-chart')).toBe(role === roles.manager);
      expect(!!root.querySelector('app-cash-flow-chart')).toBe(role === roles.manager);
      expect(!!root.querySelector('app-notifications-panel')).toBe(role === roles.manager);
      expect(!!root.querySelector('#recent-sales')).toBe(salesRequests > 0);
      expect(!!root.querySelector('#recent-purchases')).toBe(purchaseRequests > 0);
      expect(root.querySelector('#activity-heading')).toBeNull();
      expect(root.querySelector('#registrations-heading')).not.toBeNull();
      expect(root.querySelectorAll('.erp-registration-metric')).toHaveLength(registrations.length);
      expect(root.querySelectorAll('.erp-registration-count')).toHaveLength(registrations.length);
      expect(root.querySelectorAll('.erp-registration-title svg')).toHaveLength(
        registrations.length,
      );
      expect(root.querySelector('app-registrations-overview a')).toBeNull();
    });
  }
});
