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
  function render(role: string, summaryStatuses?: Array<'PENDENTE' | 'FINALIZADA' | 'CANCELADA'>) {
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
      const req = http.expectOne((r) => r.url === '/api/sales' && r.params.get('size') === '20');
      expect(req.request.params.keys().sort()).toEqual(['page', 'size', 'sort']);
      req.flush({
        content: [{ ...sale, status }],
        number: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1,
      });
      const summary = (summaryStatuses ?? [status]).map((itemStatus, index) => ({
        ...sale,
        id: index + 1,
        status: itemStatus,
      }));
      for (let number = 0; number < Math.ceil(summary.length / 100); number++) {
        http
          .expectOne(
            (r) =>
              r.url === '/api/sales' &&
              r.params.get('size') === '100' &&
              r.params.get('page') === String(number),
          )
          .flush({
            content: summary.slice(number * 100, (number + 1) * 100),
            number,
            size: 100,
            totalPages: Math.ceil(summary.length / 100),
            totalElements: summary.length,
          });
      }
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
  it('envia a venda sem funcionário, com descontos e pagamento suficiente', () => {
    const { select, root, click, http, update } = createForm();
    function input(id: string, value: string) {
      const field = root.querySelector<HTMLInputElement>('#' + id)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      update();
    }
    select('order-partner');
    select('order-product-0');
    http.expectOne('/api/stock/availability/3').flush({ productId: 3, quantity: 5 });
    update();
    expect(root.querySelector('#order-stock-0')?.textContent).toContain('Disponível: 5');
    input('order-quantity-0', '2');
    input('order-item-discount-0', '200');
    input('order-discount', '300');
    input('order-notes', ' Balcão ');
    select('order-payment-method-0');
    input('order-payment-amount-0', '44.99');
    click('Registrar venda');
    http.expectNone('/api/sales');
    expect(root.textContent).toContain('cobrir o total');
    input('order-payment-amount-0', '4500');
    input('order-quantity-0', '6');
    expect(root.querySelector('#order-stock-0')?.textContent).toContain('Estoque insuficiente');
    click('Registrar venda');
    http.expectNone('/api/sales');
    expect(root.textContent).toContain('excede o estoque disponível');
    input('order-quantity-0', '2');
    click('Registrar venda');
    const req = http.expectOne({ method: 'POST', url: '/api/sales' });
    expect(req.request.body).toEqual({
      clientId: 101,
      discount: 3,
      notes: 'Balcão',
      items: [{ productId: 3, quantity: 2, discount: 2 }],
      payments: sale.payments,
    });
    req.flush(sale);
  });

  for (const status of [403, 404]) {
    it(`registra venda pendente quando a consulta de estoque retorna ${status}`, () => {
      const { select, root, click, http, update } = createForm();
      select('order-partner');
      select('order-product-0');
      http
        .expectOne('/api/stock/availability/3')
        .flush({}, { status, statusText: status === 403 ? 'Forbidden' : 'Not Found' });
      update();
      expect(root.querySelector('#order-stock-0')?.textContent).toContain(
        'Estoque será verificado ao finalizar a venda.',
      );
      select('order-payment-method-0');
      const amount = root.querySelector<HTMLInputElement>('#order-payment-amount-0')!;
      amount.value = '2500';
      amount.dispatchEvent(new Event('input'));
      update();
      click('Registrar venda');
      http.expectOne({ method: 'POST', url: '/api/sales' }).flush(sale);
    });
  }

  function details(role: string) {
    const view = render(role);
    view.click('#9');
    view.catalog();
    view.http.expectOne('/api/sales/9').flush(sale);
    view.update();
    return view;
  }
  for (const [role, button, confirm, action, status, label] of [
    [roles.sales, 'Finalizar', 'Confirmar finalização', 'finalize', 'FINALIZADA', 'Finalizada'],
    [roles.manager, 'Cancelar venda', 'Confirmar cancelamento', 'cancel', 'CANCELADA', 'Cancelada'],
  ]) {
    it(button + ' atualiza a lista e os detalhes da venda pendente', () => {
      const { root, http, click, list, catalog, update } = details(role);
      expect(root.textContent).toContain('Ana');
      expect(root.textContent).toContain('Pix');
      click(button);
      http.expectNone((r) => r.method === 'PATCH');
      click(confirm);
      http
        .expectOne({ method: 'PATCH', url: '/api/sales/' + action + '/9' })
        .flush({ ...sale, status });
      update();
      list(status);
      catalog();
      http.expectOne('/api/sales/9').flush({ ...sale, status });
      update();
      expect(root.textContent).toContain(label);
      expect(root.textContent).not.toContain('Finalizar');
      expect(root.textContent).not.toContain('Cancelar venda');
      click('Voltar à lista');
      expect(root.querySelector('tbody')?.textContent).toContain(label);
    });
  }

  it('mantém a venda pendente se a API negar a finalização', () => {
    const { root, http, click, update } = details(roles.sales);
    click('Finalizar');
    click('Confirmar finalização');
    http
      .expectOne({ method: 'PATCH', url: '/api/sales/finalize/9' })
      .flush(null, { status: 403, statusText: 'Forbidden' });
    update();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('permissão');
    expect(root.textContent).toContain('Pendente');
    expect(root.textContent).not.toContain('Venda finalizada');
  });
  it('oferece clientes ativos de todas as páginas', () => {
    const { select } = createForm();
    const partner = select('order-partner');
    expect(partner.textContent).not.toContain('Cliente 0');
    expect(partner.textContent).toContain('Cliente 1');
    expect(partner.selectedOptions[0].textContent.trim()).toBe('Lia');
  });

  it('centraliza a tela de formas de pagamento', () => {
    const { root, http, click, update } = render(roles.sales);
    click('Formas de pagamento');
    http.expectOne('/api/payment-methods').flush([{ id: 5, name: 'Pix' }]);
    update();
    expect(root.querySelector('.erp-form-page #payment-methods-heading')).not.toBeNull();
    expect(
      root.querySelector('.erp-form-page [aria-label="Formas de pagamento cadastradas"]'),
    ).not.toBeNull();
  });

  it('conta os status de vendas em todas as páginas', () => {
    const statuses: Array<'PENDENTE' | 'FINALIZADA' | 'CANCELADA'> = [
      ...Array(99).fill('PENDENTE'),
      'FINALIZADA',
      'CANCELADA',
    ];
    const { root } = render(roles.sales, statuses);
    const counts = root.querySelector('.erp-order-counts')!;
    expect(counts.querySelector('.erp-order-count-total')?.textContent).toContain('101');
    expect(counts.querySelector('.erp-order-count-completed')?.textContent).toContain('1');
    expect(counts.querySelector('.erp-order-count-pending')?.textContent).toContain('99');
    expect(counts.querySelector('.erp-order-count-canceled')?.textContent).toContain('1');
    expect(root.querySelector('th:nth-child(4)')?.textContent).toBe('Status');
  });
});
