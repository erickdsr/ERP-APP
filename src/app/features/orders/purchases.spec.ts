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
      .expectOne((r) => r.url === '/api/purchases' && r.params.get('size') === '20')
      .flush({
        content: [{ ...purchase, status }],
        number: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1,
      });
    http
      .expectOne((r) => r.url === '/api/purchases' && r.params.get('size') === '100')
      .flush({
        content: [{ ...purchase, status }],
        number: 0,
        size: 100,
        totalPages: 1,
        totalElements: 1,
      });
    update();
    return { root, http, update, click, products };
  }
  function detail(role: string, status = 'PENDENTE') {
    const view = render(role, status);
    expect(view.root.querySelector('tbody')?.textContent).toContain('Indisponível');
    view.click('#7');
    view.products();
    view.http.expectOne('/api/purchases/7').flush({ ...purchase, status });
    view.update();
    return view;
  }

  for (const [role, button, confirm, action, status, message] of [
    [roles.stock, 'Receber', 'Confirmar recebimento', 'confirm', 'RECEBIDA', 'Compra recebida'],
    [
      roles.buyer,
      'Cancelar compra',
      'Confirmar cancelamento',
      'cancel',
      'CANCELADA',
      'Compra cancelada',
    ],
  ]) {
    it('permite ' + button + ' sem mostrar custos restritos ou permitir exclusão', () => {
      const { root, http, click, update, products } = detail(role);
      expect(root.textContent?.match(/Indisponível/g)).toHaveLength(3);
      expect(root.textContent).not.toContain('0,00');
      expect(root.textContent).not.toContain('Excluir compra');
      click(button);
      click(confirm);
      const changed = { ...purchase, status };
      http.expectOne({ method: 'PATCH', url: '/api/purchases/' + action + '/7' }).flush(changed);
      update();
      products();
      http.expectOne('/api/purchases/7').flush(changed);
      http
        .expectOne((r) => r.url === '/api/purchases' && r.params.get('size') === '20')
        .flush({ content: [changed], number: 0, size: 20, totalElements: 1, totalPages: 1 });
      http
        .expectOne((r) => r.url === '/api/purchases' && r.params.get('size') === '100')
        .flush({ content: [changed], number: 0, size: 100, totalElements: 1, totalPages: 1 });
      update();
      expect(root.textContent).toContain(message);
      expect(root.textContent).not.toContain('Cancelar compra');
      expect(root.textContent).not.toContain('Receber');
    });
  }

  for (const [status, action, message] of [
    ['PENDENTE', 'DELETED', 'Compra excluída.'],
    ['CANCELADA', 'DEACTIVATED', 'Compra desativada.'],
    ['RECEBIDA', 'DEACTIVATED', 'Compra desativada.'],
  ]) {
    it('mostra ao gerente o resultado da exclusão de compra ' + status, () => {
      const { root, http, click, update } = detail(roles.manager, status);
      click('Excluir compra');
      expect(root.textContent).toContain('pendentes sem movimentações');
      click('Confirmar exclusão');
      http
        .expectOne({ method: 'DELETE', url: '/api/purchases/7' })
        .flush({ success: true, action, message: 'OK' });
      update();
      http
        .expectOne((r) => r.url === '/api/purchases' && r.params.get('size') === '20')
        .flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 });
      http
        .expectOne((r) => r.url === '/api/purchases' && r.params.get('size') === '100')
        .flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0 });
      update();
      expect(root.textContent).toContain(message);
    });
  }

  it('mantém os detalhes quando a API bloqueia a exclusão', () => {
    const { root, http, click, update } = detail(roles.manager);
    click('Excluir compra');
    click('Confirmar exclusão');
    http
      .expectOne({ method: 'DELETE', url: '/api/purchases/7' })
      .flush({ success: false, action: 'BLOCKED', message: 'Operação bloqueada' });
    update();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('Operação bloqueada');
    expect(root.textContent).toContain('Compra #7');
  });

  it('mostra o total e os status das compras', () => {
    const { root } = render(roles.buyer, 'RECEBIDA');
    const counts = root.querySelector('.erp-order-counts')!;
    expect(counts.querySelector('.erp-order-count-total')?.textContent).toContain('1');
    expect(counts.querySelector('.erp-order-count-completed')?.textContent).toContain('Receb.');
    expect(counts.querySelector('.erp-order-count-completed')?.textContent).toContain('1');
    expect(counts.querySelector('.erp-order-count-pending')?.textContent).toContain('0');
    expect(counts.querySelector('.erp-order-count-canceled')?.textContent).toContain('0');
    expect(root.querySelector('th:nth-child(4)')?.textContent).toBe('Status');
    expect(root.querySelector('.erp-order-status-completed')?.textContent).toContain('Recebida');
  });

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
    expect(cost.value).toBe('00,00');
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
