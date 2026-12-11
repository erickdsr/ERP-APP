import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { roleLabel } from '../core/auth/permissions';
import { AuthService } from '../core/auth/auth.service';
import { workspaceModules } from '../workspace.routes';

@Component({
  selector: 'app-workspace-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './workspace.layout.html',
})
export class WorkspaceLayout {
  protected readonly auth = inject(AuthService);
  protected readonly profile = computed(() => roleLabel(this.auth.user()?.role ?? ''));
  protected readonly sections = computed(() => {
    const role = this.auth.user()?.role ?? '';
    const modules = workspaceModules.filter((module) => module.roles.includes(role));
    return (['Operação', 'Cadastros'] as const).map((label) => ({
      label,
      modules: modules.filter((module) => module.section === label),
    }));
  });
}
