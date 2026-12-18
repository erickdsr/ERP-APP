import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { RegistrationsPage } from './registrations.page';

function setup(path: string, endpoint: string, role: string) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { routeConfig: { path }, queryParamMap: convertToParamMap({}) } },
      },
      { provide: AuthService, useValue: { user: () => ({ role }) } },
    ],
  });
  const fixture = TestBed.createComponent(RegistrationsPage);
  const root: HTMLElement = fixture.nativeElement;
  const http = TestBed.inject(HttpTestingController);
  const url = '/api/' + endpoint;
  fixture.detectChanges();
  function list(content: object[]) {
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === url && r.method === 'GET')
      .flush(
        endpoint === 'categories'
          ? content
          : {
              content,
              number: 0,
              size: 20,
              totalElements: content.length,
              totalPages: content.length ? 1 : 0,
            },
      );
    if (endpoint === 'clients') {
      http
        .expectOne(url + '/summary')
        .flush({ totalCount: content.length, activeCount: content.length, inactiveCount: 0 });
      http.expectOne((r) => r.url === url + '/filter-options/cities').flush([]);
    }
    fixture.detectChanges();
  }
  function click(label: string) {
    fixture.detectChanges();
    const button = Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent.trim() === label,
    );
    expect(button?.disabled, label).toBe(false);
    button!.click();
    fixture.detectChanges();
  }
  function fill(key: string, value: string) {
    fixture.detectChanges();
    const field = root.querySelector<HTMLInputElement | HTMLSelectElement>('#field-' + key)!;
    if (field instanceof HTMLSelectElement) {
      field.selectedIndex = Array.from(field.options).findIndex(
        (o) => o.textContent.trim() === value,
      );
      field.dispatchEvent(new Event('change'));
    } else {
      field.value = value;
      field.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
  }
  return { list, click, fill, http, url };
}

describe('Cadastros pela tela', () => {
  it.each([
    [
      'clientes',
      'clients',
      roles.sales,
      'Novo cliente',
      { clientType: 'Pessoa física', cpfCnpj: '12345678909', phone: '11999999999' },
    ],
    [
      'fornecedores',
      'suppliers',
      roles.buyer,
      'Novo fornecedor',
      {
        legalName: 'Empresa teste',
        tradeName: 'Teste',
        cnpj: '11222333000181',
        contactName: 'Contato',
        email: 'teste@example.com',
        phone: '11999999999',
        zipCode: '01001000',
        street: 'Rua A',
        number: '42',
        district: 'Centro',
        city: 'São Paulo',
        state: 'SP',
      },
    ],
    ['categorias', 'categories', roles.manager, 'Nova categoria', {}],
  ] as const)('cria e edita em %s', (path, endpoint, role, label, fields) => {
    const { list, click, fill, http, url } = setup(path, endpoint, role);
    list([]);
    click(label);
    fill('name', 'Exemplo');
    for (const [key, value] of Object.entries(fields)) fill(key, value);
    click('Salvar cadastro');
    const create = http.expectOne({ method: 'POST', url });
    expect(create.request.body.name).toBe('Exemplo');
    const row = { ...create.request.body, id: 7 };
    create.flush(row);
    list([row]);
    click('Editar');
    http.expectOne({ method: 'GET', url: url + '/7' }).flush(row);
    fill('name', 'Atualizado');
    click('Salvar cadastro');
    const update = http.expectOne({ method: 'PUT', url: url + '/7' });
    expect(update.request.body.name).toBe('Atualizado');
    update.flush({ ...row, name: 'Atualizado' });
    list([{ ...row, name: 'Atualizado' }]);
    http.verify();
  });

  it.each([
    ['clientes', 'clients', roles.sales, false],
    ['fornecedores', 'suppliers', roles.buyer, true],
    ['categorias', 'categories', roles.manager, false],
    ['produtos', 'products', roles.stock, true],
  ] as const)('aguarda confirmação conforme os vínculos em %s', (path, endpoint, role, linked) => {
    const { list, click, http, url } = setup(path, endpoint, role);
    list([{ name: 'Teste', id: 7, status: true }]);
    click('Excluir');
    http.expectOne({ method: 'GET', url: url + '/7/deletion-report' }).flush({
      hasDependencies: linked,
      physicalDeletionAllowed: !linked,
      dependencies: linked ? { purchases: 1 } : {},
    });
    http.expectNone((r) => r.method === 'DELETE');
    click(linked ? 'Confirmar desativação' : 'Confirmar exclusão');
    http
      .expectOne({ method: 'DELETE', url: url + '/7' })
      .flush({ mode: linked ? 'SOFT_DELETE' : 'PHYSICAL_DELETE' });
    list([]);
    http.verify();
  });
});
