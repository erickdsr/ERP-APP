import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { workspaceModules } from '../../workspace.routes';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  template: `
    <header class="erp-page-heading"><h1>Área de trabalho</h1></header>
    @if (modules().length) {
      <section class="erp-panel" aria-labelledby="modules-heading">
        <h2 class="erp-panel-heading" id="modules-heading">Módulos</h2>
        <ul class="erp-module-list">
          @for (module of modules(); track module.path) {
            <li>
              <a class="erp-link font-semibold" [routerLink]="['/', module.path]">{{
                module.label
              }}</a>
              <p class="erp-muted text-sm">{{ module.description }}</p>
            </li>
          }
        </ul>
      </section>
    } @else {
      <p class="erp-muted">Seu perfil ainda não tem módulos disponíveis.</p>
    }
  `,
})
export class HomePage {
  private readonly auth = inject(AuthService);
  protected readonly modules = computed(() =>
    workspaceModules.filter((module) => module.roles.includes(this.auth.user()?.role ?? '')),
  );
}
