import { HttpClient, HttpContext } from '@angular/common/http';
import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, tap } from 'rxjs';
import { API_BASE_PATH, SKIP_AUTH } from '../api/api.config';
import { AuthSession, LoginRequest, LoginResponse, isAuthSession } from './auth.models';

import { roles } from './permissions';

const SESSION_KEY = 'erp.auth.session';
const MAX_TIMER_DELAY = 2_147_483_647;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly state = signal(this.restoreSession());
  private expiryTimer?: ReturnType<typeof setTimeout>;

  readonly user = computed(() => this.state()?.user ?? null);

  readonly isOwner = computed(() => {
    const user = this.user();
    return user?.role === roles.manager && user.owner;
  });

  constructor() {
    this.scheduleExpiry();
  }

  login(credentials: LoginRequest) {
    return this.http
      .post<LoginResponse>(`${API_BASE_PATH}/auth/login`, credentials, {
        context: new HttpContext().set(SKIP_AUTH, true),
      })
      .pipe(
        map((response) => {
          const session: AuthSession = {
            accessToken: response.access_token,
            expiresAt: Date.now() + response.expires_in * 1_000,
            user: {
              employeeId: response.employeeId,
              role: response.role,
              name: response.name,
              owner: response.owner,
            },
          };

          if (response.token_type !== 'Bearer' || !isAuthSession(session)) {
            throw new Error('Resposta de autenticação inválida.');
          }

          return session;
        }),
        tap((session) => this.saveSession(session)),
        map((session) => session.user),
      );
  }

  currentSession(): AuthSession | null {
    const session = this.state();
    return session && session.expiresAt > Date.now() ? session : null;
  }

  logout(): void {
    this.saveSession(null);
    void this.router.navigate(['/login'], { replaceUrl: true });
  }

  invalidate(session: AuthSession): void {
    if (session !== this.state()) {
      return;
    }

    this.saveSession(null);
    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url },
      replaceUrl: true,
    });
  }

  private restoreSession(): AuthSession | null {
    try {
      const storage = this.document.defaultView?.sessionStorage;
      const saved = storage?.getItem(SESSION_KEY);

      if (saved) {
        let session: unknown;
        try {
          session = JSON.parse(saved);
          // Sessões anteriores ao campo owner não comprovam titularidade.
          if (session && typeof session === 'object' && 'user' in session) {
            const user = session.user;
            if (user && typeof user === 'object' && !('owner' in user)) {
              session = { ...session, user: { ...user, owner: false } };
            }
          }
        } catch {
          session = null;
        }

        if (isAuthSession(session)) {
          return session;
        }

        storage?.removeItem(SESSION_KEY);
      }
    } catch {
      // A sessão continua disponível em memória quando o navegador bloqueia o armazenamento.
    }

    return null;
  }

  private saveSession(session: AuthSession | null): void {
    this.state.set(session);
    this.scheduleExpiry();

    try {
      const storage = this.document.defaultView?.sessionStorage;
      if (session) {
        storage?.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        storage?.removeItem(SESSION_KEY);
      }
    } catch {
      // O estado em memória continua valendo até recarregar ou fechar a aba.
    }
  }

  private scheduleExpiry(): void {
    clearTimeout(this.expiryTimer);
    const session = this.state();

    if (session) {
      const delay = Math.min(session.expiresAt - Date.now(), MAX_TIMER_DELAY);
      this.expiryTimer = setTimeout(() => {
        if (session.expiresAt <= Date.now()) {
          this.invalidate(session);
        } else {
          this.scheduleExpiry();
        }
      }, delay);
    }
  }
}
