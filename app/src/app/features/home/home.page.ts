import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

const roleLabels: Readonly<Record<string, string>> = {
  ROLE_ADMIN: 'Administrador',
  ROLE_MANAGER: 'Gerente',
  ROLE_SALESPERSON: 'Vendedor',
  ROLE_STOCK: 'Estoquista',
  ROLE_BUYER: 'Comprador',
};

@Component({
  selector: 'app-home-page',
  template: `
    <h1 class="text-3xl font-semibold tracking-tight">Área de trabalho</h1>
    @if (profile(); as role) {
      <p class="mt-2 text-sm text-slate-600">Perfil de acesso: {{ role }}</p>
    }
  `,
})
export class HomePage {
  private readonly auth = inject(AuthService);

  protected readonly profile = computed(() => {
    const role = this.auth.user()?.role;
    return role ? (roleLabels[role] ?? role) : null;
  });
}
