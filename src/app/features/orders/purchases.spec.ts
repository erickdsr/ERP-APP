import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { OrdersPage } from './orders.page';

describe('Compras', () => {
  const purchase = {
    id: 7,
    supplierId: 101,
    supplierName: 'Oficina',
    employeeId: 4,
    employeeName: 'Ana',
    createdAt: '2026-01-01T00:00:00Z',
    status: 'PENDENTE',
    active: true,
    total: null,
    items: [{ productId: 3, quantity: 1, unitCost: null, subtotal: null }],
  };
  function render(role: string, status = 'PENDENTE') {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'compras' } } } },
        { provide: AuthService, useValue: { user: () => ({ role, employeeId: 4, name: 'Ana' }) } },
      ],
    });
    const fixture = TestBed.createComponent(OrdersPage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const update = () => fixture.detectChanges();
    const click = (text: string) => {
      Array.from(root.querySelectorAll('button'))
        .find((b) => b.textContent.trim() === text)!
        .click();
      update();
    };
    function products() {
      http
        .expectOne((r) => r.url === '/api/products')
        .flush({
          content: [{ id: 3, name: 'Peça', status: true, costPrice: null }],
          number: 0,
          size: 100,
          totalPages: 1,
          totalElements: 1,
        });
    }
    update();
    http
      .expectOne((r) => r.url === '/api/purchases')
      .flush({
        content: [{ ...purchase, status }],
        number: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1,
      });
    update();
    return { root, http, update, click, products };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('registra custo manual e fornecedor da segunda página sem enviar funcionário', () => {
    const { root, http, update, click, products } = render(roles.buyer);
    click('Nova compra');
    products();
    for (const number of [0, 1]) {
      const req = http.expectOne((r) => r.url === '/api/suppliers');
      expect(req.request.params.get('page')).toBe(String(number));
      expect(req.request.params.get('size')).toBe('100');
      expect(req.request.params.get('includeInactive')).toBe('false');
      const content = number
        ? [{ id: 101, name: 'Oficina', status: true }]
        : Array.from({ length: 100 }, (_, i) => ({
            id: i + 1,
            name: 'Empresa ' + i,
            status: i !== 0,
          }));
      req.flush({ number, size: 100, totalPages: 2, totalElements: 101, content });
    }
    update();
    function select(id: string) {
      const field = root.querySelector<HTMLSelectElement>('#' + id)!;
      field.selectedIndex = field.options.length - 1;
      field.dispatchEvent(new Event('change'));
      update();
      return field;
    }
    const partner = select('order-partner');
    expect(partner.textContent).not.toContain('Empresa 0');
    expect(partner.selectedOptions[0].textContent.trim()).toBe('Oficina');
    select('order-product-0');
    const cost = root.querySelector<HTMLInputElement>('#order-unit-cost-0')!;
    expect(cost.value).toBe('');
    expect(root.textContent).not.toContain('0,00');
    click('Registrar compra');
    http.expectNone('/api/purchases');
    cost.value = '12.50';
    cost.dispatchEvent(new Event('input'));
    update();
    expect(root.textContent).toContain('12,50');
    click('Registrar compra');
    const req = http.expectOne({ method: 'POST', url: '/api/purchases' });
    expect(req.request.body).toEqual({
      supplierId: 101,
      notes: '',
      items: [{ productId: 3, quantity: 1, unitCost: 12.5 }],
    });
    req.flush(purchase);
  });
});
