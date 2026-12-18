import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideContact,
  LucideDynamicIcon,
  type LucideIconData,
  LucideLayoutDashboard,
  LucideLogOut,
  LucideMenu,
  LucidePackage,
  LucideSettings,
  LucideShoppingBag,
  LucideShoppingCart,
  LucideTags,
  LucideTruck,
  LucideUsers,
  LucideWarehouse,
  LucideX,
} from '@lucide/angular';
import { fromEvent, map } from 'rxjs';
import { roleLabel } from '../core/auth/permissions';
import { AuthService } from '../core/auth/auth.service';
import { workspaceModules } from '../workspace.routes';

@Component({
  selector: 'app-workspace-layout',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    LucideDynamicIcon,
    LucideLayoutDashboard,
    LucideLogOut,
    LucideMenu,
    LucideSettings,
    LucideX,
  ],
  templateUrl: './workspace.layout.html',
})
export class WorkspaceLayout {
  private readonly desktopQuery = inject(DOCUMENT).defaultView?.matchMedia?.('(min-width: 48rem)');
  private readonly drawer = viewChild<ElementRef<HTMLDialogElement>>('mobileSidebar');

  protected readonly desktop = this.desktopQuery
    ? toSignal(
        fromEvent<MediaQueryListEvent>(this.desktopQuery, 'change').pipe(
          map((event) => event.matches),
        ),
        { initialValue: this.desktopQuery.matches },
      )
    : signal(true).asReadonly();

  protected readonly moduleIcons: Readonly<Partial<Record<string, LucideIconData>>> = {
    vendas: LucideShoppingCart.icon,
    compras: LucideShoppingBag.icon,
    estoque: LucideWarehouse.icon,
    produtos: LucidePackage.icon,
    clientes: LucideUsers.icon,
    fornecedores: LucideTruck.icon,
    categorias: LucideTags.icon,
    funcionarios: LucideContact.icon,
  };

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

  protected openMenu(): void {
    this.drawer()?.nativeElement.showModal();
  }

  protected closeOnBackdrop(event: MouseEvent, drawer: HTMLDialogElement): void {
    if (event.target === drawer) drawer.close();
  }
}
