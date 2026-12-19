import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { roles } from '../../core/auth/permissions';
import { RegistrationsPage } from './registrations.page';

describe('Funcionários', () => {
  const owner = {
    id: 1,
    name: 'Ana',
    cpf: '12345678901',
    email: 'ana@example.com',
    roleName: 'Gerente',
    status: true,
    owner: true,
  };
  const manager = { ...owner, id: 2, name: 'Bruno', owner: false };
  const seller = { ...manager, id: 3, name: 'Carla', roleName: 'SALESPERSON' };
  function render(principal = false) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              routeConfig: { path: 'funcionarios' },
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        {
          provide: AuthService,
          useValue: {
            user: () => ({ role: roles.manager, employeeId: principal ? 1 : 2, owner: principal }),
            isOwner: () => principal,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(RegistrationsPage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const update = () => fixture.detectChanges();
    update();
    http
      .expectOne((r) => r.url === '/api/employees')
      .flush({
        content: [owner, manager, seller],
        number: 0,
        size: 20,
        totalElements: 3,
        totalPages: 1,
      });
    update();
    const rows = root.querySelectorAll('tbody tr');
    const click = (label: string, scope: ParentNode = root) => {
      Array.from(scope.querySelectorAll('button'))
        .find((button) => button.textContent.trim() === label)!
        .click();
      update();
    };
    return { http, root, rows, click, update };
  }
  it('permite ao proprietário cadastrar gerente sem enviar titularidade', () => {
    const { root, http, click, update } = render(true);
    click('Novo funcionário');
    for (const [key, value] of Object.entries({
      name: 'Davi',
      cpf: '12345678901',
      email: 'davi@example.com',
      password: 'teste123',
    })) {
      const input = root.querySelector<HTMLInputElement>('#field-' + key)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    const profile = root.querySelector<HTMLSelectElement>('#field-roleName')!;
    profile.selectedIndex = Array.from(profile.options).findIndex(
      (option) => option.textContent.trim() === 'Gerente',
    );
    profile.dispatchEvent(new Event('change'));
    update();
    click('Salvar cadastro');
    const request = http.expectOne({ method: 'POST', url: '/api/employees' });
    expect(request.request.body).toMatchObject({ roleName: 'MANAGER', status: true });
    expect(request.request.body.owner).toBeUndefined();
    request.flush({ ...manager, id: 4, name: 'Davi' });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  it('mostra ao gerente comum vínculos sem exclusão e perfis sem gerente', () => {
    const { rows, root, http, click, update } = render();
    expect(rows[0].textContent).toContain('Gerente proprietário');
    for (const row of [rows[0], rows[1]]) {
      expect(row.textContent).not.toContain('Editar');
      expect(row.textContent).not.toContain('Excluir');
    }
    expect(rows[2].textContent).toContain('Editar');
    click('Vínculos', rows[0]);
    http
      .expectOne('/api/employees/1/deletion-report')
      .flush({ physicalDeletionAllowed: true, hasDependencies: false, dependencies: {} });
    update();
    expect(root.textContent).not.toContain('Confirmar exclusão');
    click('Voltar à lista');
    click('Novo funcionário');
    const options = root.querySelector('#field-roleName')!.textContent;
    expect(options).not.toContain('Gerente');
    expect(options).not.toContain('Financeiro');
    expect(options).toContain('Vendedor');
    expect(options).toContain('Estoquista');
    expect(options).toContain('Comprador');
  });
  it('mantém o proprietário ativo e gerente ao editar seus dados', () => {
    const { rows, root, http, click, update } = render(true);
    expect(rows[0].textContent).not.toContain('Excluir');
    expect(rows[1].textContent).toContain('Excluir');
    click('Editar', rows[0]);
    http.expectOne('/api/employees/1').flush(owner);
    update();
    for (const field of ['roleName', 'status'])
      expect(root.querySelector<HTMLSelectElement>('#field-' + field)!.disabled).toBe(true);
    click('Salvar cadastro');
    const request = http.expectOne({ method: 'PUT', url: '/api/employees/1' });
    expect(request.request.body).toMatchObject({ status: true, roleName: 'MANAGER' });
    expect(request.request.body.owner).toBeUndefined();
    expect(request.request.body.password).toBeUndefined();
    request.flush(owner);
  });
  it('reavalia o perfil retornado pelos detalhes antes de editar', () => {
    const { rows, root, http, click, update } = render();
    click('Editar', rows[2]);
    http.expectOne('/api/employees/3').flush({ ...seller, roleName: 'MANAGER' });
    update();
    expect(root.querySelector('#field-roleName')).toBeNull();
    expect(root.textContent).not.toContain('Editar');
  });
  it('permite ao proprietário excluir um gerente após o relatório', () => {
    const { rows, http, click, update } = render(true);
    click('Excluir', rows[1]);
    http
      .expectOne('/api/employees/2/deletion-report')
      .flush({ physicalDeletionAllowed: true, hasDependencies: false, dependencies: {} });
    update();
    click('Confirmar exclusão');
    http
      .expectOne({ method: 'DELETE', url: '/api/employees/2' })
      .flush({ mode: 'PHYSICAL_DELETE' });
  });
});
