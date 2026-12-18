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
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('oferece fornecedores ativos de todas as páginas e categorias sem paginação', () => {
    const { root, click, relations } = render(roles.manager);
    click('Novo produto');
    relations();
    const suppliers = root.querySelector('#field-supplierId')!;
    expect(suppliers.textContent).toContain('Último fornecedor');
    expect(suppliers.textContent).not.toContain('Fornecedor 0');
    expect(root.querySelector('#field-categoryId')!.textContent).toContain('Categoria A');
  });
});
