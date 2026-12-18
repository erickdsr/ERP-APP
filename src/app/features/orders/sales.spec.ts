import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { OrdersPage } from './orders.page';

describe('Vendas', () => {
  const sale = {
    id: 9,
    clientId: 101,
    clientName: 'Lia',
    employeeId: 4,
    employeeName: 'Ana',
    createdAt: '2026-01-01T00:00:00Z',
    status: 'PENDENTE',
    total: 45,
    discount: 3,
    items: [{ productId: 3, quantity: 2, unitPrice: 25, discount: 2, subtotal: 48 }],
    payments: [{ paymentMethodId: 5, amount: 45 }],
  };
  function render(role: string) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'vendas' } } } },
        { provide: AuthService, useValue: { user: () => ({ role, employeeId: 4, name: 'Ana' }) } },
      ],
    });
    const fixture = TestBed.createComponent(OrdersPage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const update = () => fixture.detectChanges();
    function click(text: string) {
      Array.from(root.querySelectorAll('button'))
        .find((b) => b.textContent.trim() === text)!
        .click();
      update();
    }
    function catalog() {
      http
        .expectOne((r) => r.url === '/api/products')
        .flush({
          content: [{ id: 3, name: 'Peça', status: true, salePrice: 25 }],
          number: 0,
          size: 100,
          totalPages: 1,
          totalElements: 1,
        });
      http.expectOne('/api/payment-methods').flush([{ id: 5, name: 'Pix' }]);
    }
    function list(status = 'PENDENTE') {
      const req = http.expectOne((r) => r.url === '/api/sales');
      expect(req.request.params.keys().sort()).toEqual(['page', 'size', 'sort']);
      req.flush({
        content: [{ ...sale, status }],
        number: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1,
      });
      update();
    }
    update();
    list();
    return { root, http, update, click, catalog, list };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  function createForm() {
    const view = render(roles.sales);
    const { root, http, update, click, catalog } = view;
    click('Nova venda');
    catalog();
    for (const number of [0, 1]) {
      const req = http.expectOne((r) => r.url === '/api/clients');
      expect(req.request.params.get('page')).toBe(String(number));
      expect(req.request.params.get('size')).toBe('100');
      expect(req.request.params.get('includeInactive')).toBe('false');
      expect(req.request.params.get('sort')).toBe('id,asc');
      const content = number
        ? [{ id: 101, name: 'Lia', status: true }]
        : Array.from({ length: 100 }, (_, i) => ({
            id: i + 1,
            name: 'Cliente ' + i,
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
    return { ...view, select };
  }
  it('oferece clientes ativos de todas as páginas', () => {
    const { select } = createForm();
    const partner = select('order-partner');
    expect(partner.textContent).not.toContain('Cliente 0');
    expect(partner.textContent).toContain('Cliente 1');
    expect(partner.selectedOptions[0].textContent.trim()).toBe('Lia');
  });
});
