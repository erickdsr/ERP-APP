import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { switchMap } from 'rxjs';
import { ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { brl, dateLabel } from '../../shared/format';
import type { Purchase, Sale } from '../orders/order.models';
import { orderStatusLabels } from '../orders/order.models';

type RecentOrder =
  | Pick<Sale, 'id' | 'clientName' | 'total' | 'status' | 'createdAt'>
  | Pick<Purchase, 'id' | 'supplierName' | 'total' | 'status' | 'createdAt' | 'active'>;

@Component({
  selector: 'app-recent-orders',
  imports: [RouterLink, LucideArrowRight],
  template: `
    <section class="erp-panel erp-recent-card" [attr.aria-labelledby]="headingId()">
      <div class="erp-panel-heading erp-recent-heading">
        <h2 [id]="headingId()">Últimas {{ kind() === 'sales' ? 'vendas' : 'compras' }}</h2>
        <a
          class="erp-link erp-recent-all-link font-normal"
          [routerLink]="kind() === 'sales' ? '/vendas' : '/compras'"
        >
          Ver todas
          <svg lucideArrowRight [size]="14" aria-hidden="true"></svg>
        </a>
      </div>
      @let result = orders();
      @if (result?.kind === 'loading') {
        <p class="erp-panel-body erp-muted" role="status">Consultando registros…</p>
      } @else if (result?.kind === 'error') {
        <div class="erp-panel-body">
          <p class="erp-error" role="alert">{{ result?.message }}</p>
          <button class="erp-link mt-2" type="button" (click)="revision.update(nextRevision)">
            Atualizar
          </button>
        </div>
      } @else if (result?.kind === 'ready') {
        @if (result.data.content.length) {
          <ol class="erp-recent-list">
            @for (order of result.data.content.slice(0, 5); track order.id) {
              <li>
                <div class="erp-recent-primary">
                  <span
                    ><strong>#{{ order.id }}</strong> · {{ partner(order) }}</span
                  >
                  <strong class="erp-recent-amount">{{ brl(order.total) }}</strong>
                </div>
                <div class="erp-recent-meta">
                  <span
                    >{{ statusLabels[order.status] }}
                    @if ('active' in order && !order.active) {
                      · Inativa
                    }
                  </span>
                  <time [attr.datetime]="order.createdAt">{{ dateLabel(order.createdAt) }}</time>
                </div>
              </li>
            }
          </ol>
        } @else {
          <p class="erp-panel-body erp-muted" role="status">
            Nenhuma {{ kind() === 'sales' ? 'venda' : 'compra' }} registrada.
          </p>
        }
      }
    </section>
  `,
})
export class RecentOrders {
  private readonly api = inject(ErpApi);
  readonly kind = input.required<'sales' | 'purchases'>();
  protected readonly headingId = computed(() => `recent-${this.kind()}`);
  protected readonly revision = signal(0);
  protected readonly nextRevision = (value: number) => value + 1;
  protected readonly brl = brl;
  protected readonly dateLabel = dateLabel;
  protected readonly statusLabels = orderStatusLabels;
  private readonly query = computed(() => ({ kind: this.kind(), revision: this.revision() }));
  protected readonly orders = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ kind }) =>
        requestState(
          this.api.page<RecentOrder>(
            kind,
            0,
            'createdAt,id,desc',
            kind === 'purchases' ? { includeInactive: true } : {},
            5,
          ),
          `Não foi possível carregar as últimas ${kind === 'sales' ? 'vendas' : 'compras'}.`,
        ),
      ),
    ),
  );

  protected partner(order: RecentOrder): string {
    if ('clientName' in order) return order.clientName || 'Cliente não informado';
    return order.supplierName || 'Fornecedor não informado';
  }
}
