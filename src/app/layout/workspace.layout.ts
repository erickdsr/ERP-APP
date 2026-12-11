import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-workspace-layout',
  imports: [RouterLink, RouterOutlet],
  template: `
    <div class="min-h-dvh bg-slate-50 text-slate-950">
      <header class="border-b border-slate-200 bg-white">
        <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a routerLink="/" class="text-lg font-bold tracking-tight text-teal-800">ERP</a>
          <div class="flex min-w-0 items-center gap-4">
            <span class="truncate text-sm text-slate-600">{{ auth.user()?.name }}</span>
            <button
              type="button"
              class="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
              (click)="auth.logout()"
            >
              Sair
            </button>
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class WorkspaceLayout {
  protected readonly auth = inject(AuthService);
}
