import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { StockPage } from './features/stock/stock.page';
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
  it('volta à primeira página ao trocar a consulta de estoque ou o produto do histórico', async () => {
    const view = render('estoque', StockPage);
    const { http, root, fixture } = view;
    const products = http.expectOne((r) => r.url === '/api/products');
    expect(products.request.params.get('size')).toBe('100');
    products.flush({
      content: [{ id: 7, name: 'Peça', status: true }],
      number: 0,
      size: 100,
      totalElements: 1,
      totalPages: 1,
    });
    navigate(view, 'stock', { finishOnSecondPage: true });
    const tabs = root.querySelectorAll<HTMLButtonElement>('button[aria-pressed]');
    tabs[1].click();
    fixture.detectChanges();
    navigate(view, 'stock/low', { finishOnSecondPage: true });
    tabs[2].click();
    fixture.detectChanges();
    navigate(view, 'stock/movements', { finishOnSecondPage: true });
    await fixture.whenStable();
    const select = root.querySelector<HTMLSelectElement>('#movement-product')!;
    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    navigate(view, 'stock/movements/7');
  });

  it('não mostra navegação quando a API nega a consulta', () => {
    const { root, fixture, http } = render('estoque', StockPage);
    http
      .expectOne((r) => r.url === '/api/products')
      .flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0 });
    http
      .expectOne((r) => r.url === '/api/stock')
      .flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(root.querySelector('[role=alert]')).not.toBeNull();
    expect(root.querySelector('app-page-footer')).toBeNull();
  });
  function navigate(
    { fixture, root, http }: ReturnType<typeof render>,
    endpoint: string,
    { finishOnSecondPage = false } = {},
  ) {
    const records = Array.from({ length: 21 }, (_, i) => ({
      id: i + 1,
      productId: 7,
      product: 7,
      quantity: 3,
      minQuantity: 4,
      type: 'ENTRADA',
      name: 'Registro ' + (i + 1),
      status: endpoint === 'sales' || endpoint === 'purchases' ? 'PENDENTE' : true,
      createdAt: '2026-01-01T00:00:00Z',
      total: 10,
      active: true,
    }));
    function respond(number: number) {
      const req = http.expectOne(
        (r) => r.url === '/api/' + endpoint && r.params.get('size') === '20',
      );
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('page')).toBe(String(number));
      expect(req.request.params.get('size')).toBe('20');
      expect(req.request.params.get('sort')).toBe(
        endpoint === 'suppliers'
          ? 'name,id,asc'
          : endpoint === 'products'
            ? 'name,asc'
            : ['purchases', 'sales'].includes(endpoint) || endpoint.startsWith('stock/movements')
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
      expect(footer.querySelector('[role="status"]')?.textContent?.trim()).toBe(
        'Página ' + (number + 1) + ' de 2',
      );
      const [prev, next] = Array.from(footer.querySelectorAll('button'));
      expect(prev.disabled).toBe(number === 0);
      expect(next.disabled).toBe(number === 1);
      return { prev, next };
    }
    const first = respond(0);
    if (endpoint === 'sales' || endpoint === 'purchases') {
      http
        .expectOne((r) => r.url === '/api/' + endpoint && r.params.get('size') === '100')
        .flush({ number: 0, size: 100, totalPages: 1, totalElements: 21, content: records });
      fixture.detectChanges();
    }
    first.next.click();
    fixture.detectChanges();
    const second = respond(1);
    if (finishOnSecondPage) return;
    second.prev.click();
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
  it('combina UF e cidade na página, preserva o resumo e abre os detalhes por ID', async () => {
    const { fixture, http, root } = render('clientes');
    const city = { estado: 'SP', cidade: 'São José dos Campos', quantidadeClientes: 1 };
    const client = {
      id: 21,
      name: 'Lia',
      state: ' sp ',
      city: ' SÃO  JOSÉ DOS CAMPOS ',
      status: true,
    };
    const page = (number: number) => {
      const req = http.expectOne((r) => r.url === '/api/clients');
      expect(req.request.params.keys().sort()).toEqual(['includeInactive', 'page', 'size', 'sort']);
      expect(req.request.params.get('includeInactive')).toBe('false');
      expect(req.request.params.get('page')).toBe(String(number));
      const content = number
        ? [client]
        : Array.from({ length: 20 }, (_, i) => ({
            id: i + 1,
            name: 'Cliente ' + i,
            state: 'SP',
            city: 'Campinas',
            status: true,
          }));
      req.flush({ number, size: 20, totalElements: 21, totalPages: 2, content });
      fixture.detectChanges();
    };
    http
      .expectOne('/api/clients/summary')
      .flush({ activeCount: 21, inactiveCount: 5, totalCount: 26 });
    http
      .expectOne(
        (r) =>
          r.url === '/api/clients/filter-options/cities' &&
          r.params.get('status') === 'active' &&
          !r.params.has('states'),
      )
      .flush([city]);
    page(0);
    await fixture.whenStable();
    function select(id: string, label: string) {
      const field = root.querySelector<HTMLSelectElement>('#registration-' + id)!;
      field.selectedIndex = Array.from(field.options).findIndex((o) =>
        o.textContent.includes(label),
      );
      expect(field.selectedIndex).toBeGreaterThan(0);
      field.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }
    select('state', 'SP');
    http
      .expectOne(
        (r) =>
          r.url === '/api/clients/filter-options/cities' &&
          r.params.get('states') === 'SP' &&
          r.params.get('status') === 'active',
      )
      .flush([city]);
    fixture.detectChanges();
    select('city', city.cidade);
    expect(root.querySelectorAll('tbody tr')).toHaveLength(0);
    root.querySelector<HTMLButtonElement>('app-page-footer button:last-child')!.click();
    fixture.detectChanges();
    page(1);
    expect(Array.from(root.querySelectorAll('dl dd'), (el) => el.textContent.trim())).toEqual([
      '26',
      '21',
      '5',
    ]);
    expect(root.querySelector('tbody')?.textContent).toContain('Lia');
    root.querySelector<HTMLButtonElement>('tbody button')!.click();
    fixture.detectChanges();
    http.expectOne('/api/clients/21').flush({ ...client, notes: 'Detalhe exclusivo' });
    fixture.detectChanges();
    expect(root.textContent).toContain('Detalhe exclusivo');
  });

  it('mantém a pesquisa e os inativos de fornecedores na página atual', async () => {
    const { fixture, http, root } = render('fornecedores');
    function page(number: number, includeInactive: boolean) {
      const req = http.expectOne((r) => r.url === '/api/suppliers');
      expect(req.request.params.keys().sort()).toEqual(['includeInactive', 'page', 'size', 'sort']);
      expect(req.request.params.get('page')).toBe(String(number));
      expect(req.request.params.get('sort')).toBe('name,id,asc');
      expect(req.request.params.get('includeInactive')).toBe(String(includeInactive));
      const content = number
        ? [{ id: 21, name: 'Ótica Central', status: false }]
        : Array.from({ length: 20 }, (_, i) => ({
            id: i + 1,
            name: 'Loja ' + i,
            status: i !== 0 || !includeInactive,
          }));
      req.flush({
        number,
        size: 20,
        content,
        totalElements: includeInactive ? 21 : 20,
        totalPages: includeInactive ? 2 : 1,
      });
      fixture.detectChanges();
    }
    page(0, false);
    await fixture.whenStable();
    expect(root.querySelector('app-page-footer [role="status"]')?.textContent?.trim()).toBe(
      'Página 1 de 1',
    );
    const query = root.querySelector<HTMLInputElement>('#registration-query')!;
    query.value = 'otica';
    query.dispatchEvent(new Event('input'));
    const status = root.querySelector<HTMLSelectElement>('#registration-status')!;
    status.value = 'inactive';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    page(0, true);
    expect(root.querySelector('tbody')).toBeNull();
    expect(root.querySelector('app-page-footer [role="status"]')?.textContent?.trim()).toBe(
      'Página 1 de 2',
    );
    root.querySelector<HTMLButtonElement>('app-page-footer button:last-child')!.click();
    fixture.detectChanges();
    page(1, true);
    expect(root.querySelector('tbody')?.textContent).toContain('Ótica Central');
    expect(root.querySelector('tbody')?.textContent).toContain('Inativo');
    expect(query.value).toBe('otica');
    status.value = 'active';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    page(0, false);
  });

  it('exibe a recusa da API sem linhas ou paginação de fornecedores', () => {
    const { fixture, http, root } = render('fornecedores');
    http
      .expectOne((r) => r.url === '/api/suppliers')
      .flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('permissão');
    expect(root.querySelector('tbody')).toBeNull();
    expect(root.querySelector('app-page-footer')).toBeNull();
  });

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
