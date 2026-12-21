import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map, of, switchMap } from 'rxjs';
import { ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import { roles, salesRoles, supplyRoles } from '../../core/auth/permissions';
import { workspaceModules } from '../../workspace.routes';
import type { ClientSummary } from '../registrations/registration.models';
import { CashFlowChart } from './cash-flow.chart';
import { MonthlySalesChart } from './monthly-sales.chart';

@Component({
  selector: 'app-home-page',
  imports: [NgTemplateOutlet, RouterLink, MonthlySalesChart, CashFlowChart],
  template: `
    <header class="erp-page-heading"><h1>Área de trabalho</h1></header>
    @if (canViewSalesChart()) {
      <div class="erp-home-grid">
        <app-monthly-sales-chart />
        <app-cash-flow-chart />
      </div>
    }
    <ng-container [ngTemplateOutlet]="homeSections" />
    <ng-template #homeSections>
      @let clients = clientSummary();
      @let stock = lowStock();
      @if (clients || stock) {
        <section class="erp-panel mb-4" aria-labelledby="activity-heading">
          <h2 class="erp-panel-heading" id="activity-heading">Acompanhamento</h2>
          <dl class="erp-detail-grid">
            @if (clients) {
              <div>
                <dt>
                  <a
                    class="erp-link"
                    routerLink="/clientes"
                    [queryParams]="{ situacao: 'inativos' }"
                    >Clientes inativos</a
                  >
                </dt>
                <dd>
                  @switch (clients.kind) {
                    @case ('loading') {
                      <span role="status">Consultando…</span>
                    }
                    @case ('error') {
                      <span class="erp-error" role="alert">{{ clients.message }}</span>
                      <button
                        class="erp-link ml-2"
                        type="button"
                        (click)="clientRevision.update(nextRevision)"
                      >
                        Atualizar
                      </button>
                    }
                    @case ('ready') {
                      <strong class="text-xl tabular-nums">{{ clients.data.inactiveCount }}</strong>
                      <span class="erp-muted ml-2"
                        >de {{ clients.data.totalCount }} cadastrados</span
                      >
                    }
                  }
                </dd>
              </div>
            }
            @if (stock) {
              <div>
                <dt>
                  <a class="erp-link" routerLink="/estoque" [queryParams]="{ visao: 'baixo' }"
                    >Produtos abaixo do mínimo</a
                  >
                </dt>
                <dd>
                  @switch (stock.kind) {
                    @case ('loading') {
                      <span role="status">Consultando…</span>
                    }
                    @case ('error') {
                      <span class="erp-error" role="alert">{{ stock.message }}</span>
                      <button
                        class="erp-link ml-2"
                        type="button"
                        (click)="stockRevision.update(nextRevision)"
                      >
                        Atualizar
                      </button>
                    }
                    @case ('ready') {
                      <strong class="text-xl tabular-nums">{{ stock.data }}</strong>
                    }
                  }
                </dd>
              </div>
            }
          </dl>
        </section>
      }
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
    </ng-template>
  `,
})
export class HomePage {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ErpApi);
  protected readonly canViewSalesChart = computed(() => this.auth.user()?.role === roles.manager);
  protected readonly clientRevision = signal(0);
  protected readonly stockRevision = signal(0);
  protected readonly nextRevision = (value: number) => value + 1;
  private readonly clientsAvailable = computed(() =>
    salesRoles.some((role) => role === this.auth.user()?.role),
  );
  private readonly stockAvailable = computed(() =>
    supplyRoles.some((role) => role === this.auth.user()?.role),
  );
  private readonly clientQuery = computed(() => ({
    enabled: this.clientsAvailable(),
    revision: this.clientRevision(),
  }));
  private readonly stockQuery = computed(() => ({
    enabled: this.stockAvailable(),
    revision: this.stockRevision(),
  }));
  protected readonly clientSummary = toSignal(
    toObservable(this.clientQuery).pipe(
      switchMap(({ enabled }) =>
        enabled
          ? requestState(this.api.get<ClientSummary>('clients/summary'), 'Resumo indisponível.')
          : of(null),
      ),
    ),
  );
  protected readonly lowStock = toSignal(
    toObservable(this.stockQuery).pipe(
      switchMap(({ enabled }) =>
        enabled
          ? requestState(
              this.api
                .page<unknown>('stock/low', 0, 'id,asc', {}, 1)
                .pipe(map((page) => page.totalElements)),
              'Estoque indisponível.',
            )
          : of(null),
      ),
    ),
  );
  protected readonly modules = computed(() =>
    workspaceModules.filter((module) => module.roles.includes(this.auth.user()?.role ?? '')),
  );
}
