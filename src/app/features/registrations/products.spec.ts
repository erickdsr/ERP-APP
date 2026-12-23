import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { RegistrationsPage } from './registrations.page';

describe('Produtos', () => {
  const product = {
    id: 7,
    name: 'Peça',
    partNumber: 'ABC',
    brand: 'Marca',
    unit: 'UN',
    status: true,
    categoryId: 1,
    supplierId: 2,
    salePrice: 50,
    costPrice: 40,
  };
  function render(role: string, costPrice: number | null = 40) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { routeConfig: { path: 'produtos' }, queryParamMap: convertToParamMap({}) },
          },
        },
        { provide: AuthService, useValue: { user: () => ({ role }) } },
      ],
    });
    const fixture = TestBed.createComponent(RegistrationsPage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const update = () => fixture.detectChanges();
    update();
    http
      .expectOne((r) => r.url === '/api/products')
      .flush({
        content: [{ ...product, costPrice }],
        number: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
      });
    update();
    function click(label: string) {
      Array.from(root.querySelectorAll('button'))
        .find((b) => b.textContent.trim() === label)!
        .click();
      update();
    }
    function relations() {
      http.expectOne('/api/categories').flush([{ id: 1, name: 'Categoria A', status: true }]);
      for (const number of [0, 1]) {
        const req = http.expectOne((r) => r.url === '/api/suppliers');
        expect(req.request.params.get('page')).toBe(String(number));
        expect(req.request.params.get('size')).toBe('100');
        expect(req.request.params.get('includeInactive')).toBe('false');
        req.flush({
          number,
          size: 100,
          totalPages: 2,
          totalElements: 101,
          content:
            number === 0
              ? Array.from({ length: 100 }, (_, i) => ({
                  id: i + 2,
                  name: 'Fornecedor ' + i,
                  status: i !== 0,
                }))
              : [{ id: 102, name: 'Último fornecedor', status: true }],
        });
      }
      update();
    }
    return { root, http, click, relations, update };
  }
  function edit(role: string, costPrice: number | null) {
    const view = render(role, costPrice);
    view.click('Editar');
    view.http.expectOne('/api/products/7').flush({ ...product, costPrice });
    view.relations();
    return view;
  }
  function input(root: HTMLElement, key: string, value: string) {
    const field = root.querySelector<HTMLInputElement>('#field-' + key)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }
  for (const role of [roles.buyer, roles.sales, roles.stock]) {
    it('oculta custo e respeita as ações de ' + role, () => {
      const { root, click, http, update } = render(role);
      expect(root.textContent).not.toContain('Novo produto');
      expect(root.textContent).not.toContain('Custo');
      expect(root.textContent?.includes('Editar')).toBe(role === roles.stock);
      expect(root.textContent?.includes('Excluir')).toBe(role === roles.stock);
      click('Peça');
      http.expectOne('/api/products/7').flush(product);
      update();
      expect(root.textContent).not.toContain('Preço de custo');
      expect(root.textContent?.includes('Editar')).toBe(role === roles.stock);
    });
  }
  it('preserva o custo nulo ao editar como gerente', () => {
    const { root, click, http } = edit(roles.manager, null);
    const cost = root.querySelector<HTMLInputElement>('#field-costPrice')!;
    expect(cost.value).toBe('00,00');
    expect(cost.getAttribute('aria-required')).toBe('false');
    click('Salvar cadastro');
    const req = http.expectOne({ method: 'PUT', url: '/api/products/7' });
    expect(req.request.body.costPrice).toBeNull();
    req.flush({ ...product, costPrice: null });
  });
  it('pede autorização ao gerente quando o custo é conhecido', () => {
    const { root, click, http, update } = edit(roles.manager, 60);
    click('Salvar cadastro');
    http.expectNone('/api/products/7');
    root.querySelector<HTMLInputElement>('[name=allowBelowCost]')!.click();
    update();
    click('Salvar cadastro');
    const req = http.expectOne({ method: 'PUT', url: '/api/products/7' });
    expect(req.request.body).toMatchObject({ costPrice: 60, allowSaleBelowCost: true });
    req.flush(product);
  });
  it('omite custo, distingue erros e exige confirmação do estoquista a cada novo preço', () => {
    const { root, click, http, update } = edit(roles.stock, null);
    expect(root.querySelector('#field-costPrice')).toBeNull();
    function save() {
      click('Salvar cadastro');
      const req = http.expectOne({ method: 'PUT', url: '/api/products/7' });
      expect(req.request.body.costPrice).toBeUndefined();
      return req;
    }
    const failure = { status: 400, statusText: 'Bad Request' };
    const warning = {
      message: 'O preco de venda esta abaixo do custo. Confirme a autorizacao para salvar.',
    };
    const selector = '[name=allowBelowCost]';
    const initial = save();
    expect(initial.request.body.allowSaleBelowCost).toBeUndefined();
    initial.flush({ message: 'Dados inválidos' }, failure);
    update();
    expect(root.querySelector(selector)).toBeNull();
    save().flush(warning, failure);
    update();
    click('Salvar cadastro');
    http.expectNone('/api/products/7');
    root.querySelector<HTMLInputElement>(selector)!.click();
    input(root, 'salePrice', '4900');
    update();
    const changed = save();
    expect(changed.request.body.allowSaleBelowCost).toBeUndefined();
    changed.flush(warning, failure);
    update();
    root.querySelector<HTMLInputElement>(selector)!.click();
    update();
    const confirmed = save();
    expect(confirmed.request.body.allowSaleBelowCost).toBe(true);
    confirmed.flush({ ...product, costPrice: null });
  });
  it('bloqueia a criação sem custo e aceita custo zero', () => {
    const { root, http, click, relations, update } = render(roles.manager);
    click('Novo produto');
    relations();
    for (const key of ['name', 'partNumber', 'brand', 'salePrice'] as const)
      input(root, key, key === 'salePrice' ? String(product[key] * 100) : String(product[key]));
    for (const key of ['unit', 'supplierId', 'categoryId']) {
      const select = root.querySelector<HTMLSelectElement>('#field-' + key)!;
      select.selectedIndex = 1;
      select.dispatchEvent(new Event('change'));
    }
    update();
    click('Salvar cadastro');
    http.expectNone('/api/products');
    expect(root.querySelector('#field-costPrice')?.getAttribute('aria-invalid')).toBe('true');
    input(root, 'costPrice', '0');
    update();
    click('Salvar cadastro');
    const req = http.expectOne({ method: 'POST', url: '/api/products' });
    expect(req.request.body.costPrice).toBe(0);
    expect(req.request.body.allowSaleBelowCost).toBeUndefined();
    req.flush(product);
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('oferece fornecedores ativos de todas as páginas e categorias sem paginação', () => {
    const { root, click, relations } = render(roles.manager);
    click('Novo produto');
    relations();
    expect(root.querySelector('#field-costPrice')?.getAttribute('aria-required')).toBe('true');
    const suppliers = root.querySelector('#field-supplierId')!;
    expect(suppliers.textContent).toContain('Último fornecedor');
    expect(suppliers.textContent).not.toContain('Fornecedor 0');
    expect(root.querySelector('#field-categoryId')!.textContent).toContain('Categoria A');
  });
});
