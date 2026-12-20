import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LoginPage } from '../../features/auth/login/login.page';
import { AuthService } from './auth.service';
import { roles } from './permissions';

describe('Sessão de autenticação', () => {
  const key = 'erp.auth.session';
  const user = { employeeId: 1, name: 'Ana', role: roles.manager };
  const saved = { accessToken: 'token', expiresAt: Date.now() + 60000, user };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.removeItem(key);
  });

  function submitLogin() {
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const credentials = { email: 'ana@example.com', password: 'teste' };
    for (const [field, value] of Object.entries(credentials)) {
      const input = form.querySelector<HTMLInputElement>(`[formControlName="${field}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    form.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    const request = TestBed.inject(HttpTestingController).expectOne({
      method: 'POST',
      url: '/api/auth/login',
    });
    expect(request.request.body).toEqual(credentials);
    return { fixture, request };
  }

  it('alterna a visibilidade da senha sem alterar o valor ou enviar o formulário', () => {
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const password = form.querySelector<HTMLInputElement>('#password')!;
    const toggle = form.querySelector<HTMLButtonElement>('button[aria-label="Mostrar senha"]')!;

    password.value = 'senha-secreta';
    password.dispatchEvent(new Event('input'));
    expect(password.type).toBe('password');
    expect(toggle.type).toBe('button');

    toggle.click();
    fixture.detectChanges();
    expect(password.type).toBe('text');
    expect(password.value).toBe('senha-secreta');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar senha');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    toggle.click();
    fixture.detectChanges();
    expect(password.type).toBe('password');
    expect(password.value).toBe('senha-secreta');
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar senha');
  });

  it('preserva a titularidade ao entrar pelo formulário', async () => {
    const { fixture, request } = submitLogin();
    request.flush({
      ...user,
      owner: true,
      token_type: 'Bearer',
      access_token: 'token',
      expires_in: 60,
    });
    await fixture.whenStable();
    expect(TestBed.inject(AuthService).isOwner()).toBe(true);
    expect(JSON.parse(sessionStorage.getItem(key)!).user.owner).toBe(true);
  });

  it.each(['ROLE_FINANCIAL', 'ROLE_DESCONHECIDO'])(
    'recusa o login para o perfil não suportado %s',
    async (role) => {
      const { fixture, request } = submitLogin();
      request.flush({
        ...user,
        role,
        owner: false,
        token_type: 'Bearer',
        access_token: 'token',
        expires_in: 60,
      });
      await fixture.whenStable();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
      expect(TestBed.inject(AuthService).currentSession()).toBeNull();
      expect(sessionStorage.getItem(key)).toBeNull();
    },
  );

  it.each(['ROLE_FINANCIAL', 'ROLE_DESCONHECIDO'])(
    'descarta sessão armazenada com o perfil não suportado %s',
    (role) => {
      sessionStorage.setItem(key, JSON.stringify({ ...saved, user: { ...user, role } }));
      expect(TestBed.inject(AuthService).currentSession()).toBeNull();
      expect(sessionStorage.getItem(key)).toBeNull();
    },
  );

  it('mantém a sessão antiga sem presumir titularidade', () => {
    sessionStorage.setItem(key, JSON.stringify(saved));
    const auth = TestBed.inject(AuthService);
    expect(auth.user()).toEqual({ ...user, owner: false });
    expect(auth.isOwner()).toBe(false);
  });

  it('restaura a titularidade do gerente', () => {
    sessionStorage.setItem(key, JSON.stringify({ ...saved, user: { ...user, owner: true } }));
    expect(TestBed.inject(AuthService).isOwner()).toBe(true);
  });

  it('descarta sessão com titularidade inválida', () => {
    sessionStorage.setItem(key, JSON.stringify({ ...saved, user: { ...user, owner: 'true' } }));
    expect(TestBed.inject(AuthService).currentSession()).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it('não concede titularidade a outro perfil', () => {
    sessionStorage.setItem(
      key,
      JSON.stringify({ ...saved, user: { ...user, role: roles.sales, owner: true } }),
    );
    expect(TestBed.inject(AuthService).isOwner()).toBe(false);
  });
});
