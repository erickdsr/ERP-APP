import { Component, computed, inject, signal, type Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  LucideContact,
  LucideDynamicIcon,
  LucidePackage,
  LucideTruck,
  LucideUsers,
} from '@lucide/angular';
import { map, of, switchMap } from 'rxjs';
import { ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import {
  managementRoles,
  productReadRoles,
  salesRoles,
  supplyRoles,
} from '../../core/auth/permissions';

@Component({
  selector: 'app-registrations-overview',
  imports: [LucideDynamicIcon],
  template: `
    <section class="erp-panel" aria-labelledby="registrations-heading">
      <h2 class="erp-panel-heading" id="registrations-heading">Cadastros</h2>
      <dl class="erp-registration-grid">
        @for (metric of metrics; track metric.path) {
          @if (metric.visible()) {
            <div class="erp-registration-metric">
              <dt class="erp-registration-title">
                <svg [lucideIcon]="metric.icon" [size]="20" aria-hidden="true"></svg>
                <span>{{ metric.label }}</span>
              </dt>
              <dd>
                @let result = metric.state();
                @switch (result?.kind) {
                  @case ('loading') {
                    <span class="erp-muted" role="status">Consultando…</span>
                  }
                  @case ('error') {
                    <span class="erp-error" role="alert">{{ result?.message }}</span>
                    <button
                      class="erp-link mt-1"
                      type="button"
                      (click)="revision.update(nextRevision)"
                    >
                      Atualizar
                    </button>
                  }
                  @case ('ready') {
                    <strong class="erp-registration-count">{{ result?.data }}</strong>
                  }
                }
              </dd>
            </div>
          }
        }
      </dl>
    </section>
  `,
})
export class RegistrationsOverview {
  private readonly api = inject(ErpApi);
  private readonly auth = inject(AuthService);
  protected readonly revision = signal(0);
  protected readonly nextRevision = (value: number) => value + 1;
  private readonly role = computed(() => this.auth.user()?.role ?? '');
  private readonly canReadProducts = computed(() =>
    productReadRoles.some((role) => role === this.role()),
  );
  private readonly canReadClients = computed(() => salesRoles.some((role) => role === this.role()));
  private readonly canReadEmployees = computed(() =>
    managementRoles.some((role) => role === this.role()),
  );
  private readonly canReadSuppliers = computed(() =>
    supplyRoles.some((role) => role === this.role()),
  );

  protected readonly metrics = [
    {
      path: 'produtos',
      label: 'Produtos',
      icon: LucidePackage.icon,
      visible: this.canReadProducts,
      state: this.count('products', 'produtos', this.canReadProducts),
    },
    {
      path: 'clientes',
      label: 'Clientes',
      icon: LucideUsers.icon,
      visible: this.canReadClients,
      state: this.count('clients', 'clientes', this.canReadClients),
    },
    {
      path: 'funcionarios',
      label: 'Funcionários',
      icon: LucideContact.icon,
      visible: this.canReadEmployees,
      state: this.count('employees', 'funcionários', this.canReadEmployees),
    },
    {
      path: 'fornecedores',
      label: 'Fornecedores',
      icon: LucideTruck.icon,
      visible: this.canReadSuppliers,
      state: this.count('suppliers', 'fornecedores', this.canReadSuppliers),
    },
  ];

  private count(path: string, label: string, visible: Signal<boolean>) {
    const query = computed(() => ({ enabled: visible(), revision: this.revision() }));
    return toSignal(
      toObservable(query).pipe(
        switchMap(({ enabled }) =>
          enabled
            ? requestState(
                this.api
                  .page<unknown>(path, 0, 'id,asc', { includeInactive: true }, 1)
                  .pipe(map((page) => page.totalElements)),
                `Não foi possível carregar ${label}.`,
              )
            : of(null),
        ),
      ),
    );
  }
}
