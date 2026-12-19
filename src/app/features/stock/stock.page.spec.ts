import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { StockPage } from './stock.page';

describe('Cadastro de estoque', () => {
  const record = { id: 5, productId: 7, quantity: 12, minQuantity: 3, location: 'A' };
  function render(role: string) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({}) } },
        },
        { provide: AuthService, useValue: { user: () => ({ role }) } },
      ],
    });
    const fixture = TestBed.createComponent(StockPage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const update = () => fixture.detectChanges();
    function click(text: string) {
      Array.from(root.querySelectorAll('button'))
        .find((b) => b.textContent.trim() === text)!
        .click();
      update();
    }
    function input(id: string, value: string) {
      const field = root.querySelector<HTMLInputElement>('#stock-' + id)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      update();
    }
    update();
    http
      .expectOne((r) => r.url === '/api/products')
      .flush({
        content: [
          { id: 7, name: 'Peça', status: false },
          { id: 8, name: 'Filtro', status: true },
        ],
        number: 0,
        size: 100,
        totalPages: 1,
        totalElements: 2,
      });
    http
      .expectOne((r) => r.url === '/api/stock')
      .flush({
        content: [{ ...record, quantity: 10 }],
        number: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1,
      });
    update();
    function details() {
      click('Peça');
      http.expectOne('/api/stock/5').flush(record);
      update();
    }
    return { root, http, update, click, input, details };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  for (const role of [roles.manager, roles.stock]) {
    it('preserva produto e saldo dos detalhes no PATCH para ' + role, () => {
      const { root, http, click, input, details } = render(role);
      details();
      click('Editar estoque');
      const product = root.querySelector<HTMLSelectElement>('#stock-product')!;
      expect(product.disabled).toBe(true);
      expect(product.selectedOptions[0].textContent).toContain('Peça');
      const quantity = root.querySelector<HTMLInputElement>('#stock-quantity')!;
      expect(quantity.disabled).toBe(true);
      expect(quantity.value).toBe('12');
      expect(root.querySelector('input[type=checkbox]')).toBeNull();
      input('minimum', '0');
      input('location', ' B ');
      click('Salvar estoque');
      const req = http.expectOne({ method: 'PATCH', url: '/api/stock/5' });
      expect(req.request.body).toEqual({
        productId: 7,
        quantity: 12,
        minQuantity: 0,
        location: 'B',
      });
      req.flush({ ...record, minQuantity: 0, location: 'B' });
    });
  }
  it('reabilita produto e saldo ao criar após cancelar uma edição', () => {
    const { root, http, click, input, update, details } = render(roles.stock);
    details();
    click('Editar estoque');
    click('Cancelar');
    click('Novo estoque');
    const product = root.querySelector<HTMLSelectElement>('#stock-product')!;
    expect(product.disabled).toBe(false);
    expect(product.textContent).not.toContain('Peça');
    expect(root.querySelector<HTMLInputElement>('#stock-quantity')!.disabled).toBe(false);
    product.selectedIndex = 1;
    product.dispatchEvent(new Event('change'));
    update();
    input('quantity', '6');
    click('Salvar estoque');
    const req = http.expectOne({ method: 'POST', url: '/api/stock' });
    expect(req.request.body).toEqual({ productId: 8, quantity: 6, minQuantity: 5, location: null });
    req.flush({ id: 6, ...req.request.body });
  });
  it('mantém a consulta do comprador sem ações de escrita', () => {
    const { root, details } = render(roles.buyer);
    expect(root.textContent).not.toContain('Novo estoque');
    details();
    expect(root.textContent).not.toContain('Editar estoque');
    expect(root.textContent).toContain('Ver movimentações');
  });
});
