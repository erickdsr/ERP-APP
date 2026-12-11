import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize, of, switchMap } from 'rxjs';
import { apiError, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import { managementRoles } from '../../core/auth/permissions';
import { FocusHeading } from '../../shared/focus-heading.directive';
import { brl, dateLabel, searchKey } from '../../shared/format';
import { ProductCatalog, productLabel } from '../products/product-catalog.service';
import { orderStatusLabels, Purchase, PurchaseDeletion } from './order.models';
import { OrderForm } from './order-form';

type OrderAction = 'confirm' | 'cancel' | 'delete';
type OrderStatusFilter = 'all' | Purchase['status'];
type Visibility = 'active' | 'inactive' | 'all';

@Component({
  selector: 'app-orders-page',
  imports: [FormsModule, FocusHeading, OrderForm],
  templateUrl: './orders.page.html',
})
export class OrdersPage {
  private readonly api = inject(ErpApi);
  private readonly catalog = inject(ProductCatalog);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private readonly revision = signal(0);

  protected readonly canDelete = computed(() =>
    managementRoles.some((role) => role === this.auth.user()?.role),
  );
  protected readonly view = signal<'list' | 'new' | number>('list');
  protected readonly query = signal('');
  protected readonly status = signal<OrderStatusFilter>('all');
  protected readonly visibility = signal<Visibility>('active');
  protected readonly pendingAction = signal<OrderAction | null>(null);
  protected readonly saving = signal(false);
  protected readonly actionError = signal('');
  protected readonly success = signal('');
  protected readonly statusLabels = orderStatusLabels;
  protected readonly brl = brl;
  protected readonly dateLabel = dateLabel;

  private readonly listQuery = computed(() => ({
    includeInactive: this.visibility() !== 'active',
    revision: this.revision(),
  }));
  protected readonly list = toSignal(
    toObservable(this.listQuery).pipe(
      switchMap(({ includeInactive }) =>
        requestState(
          this.api.get<Purchase[]>('purchases', { includeInactive }),
          'Não foi possível carregar as compras.',
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } },
  );
  protected readonly rows = computed(() => {
    const result = this.list();
    if (result.kind !== 'ready') return [];
    const status = this.status();
    const visibility = this.visibility();
    const query = searchKey(this.query()).replace(/^#/, '');
    return result.data
      .filter(
        (order) =>
          (status === 'all' || status === order.status) &&
          (visibility === 'all' || order.active === (visibility === 'active')) &&
          searchKey([order.id, this.partner(order), this.employee(order)].join(' ')).includes(
            query,
          ),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  });
  private readonly detailQuery = computed(() => ({ id: this.view(), revision: this.revision() }));
  protected readonly detail = toSignal(
    toObservable(this.detailQuery).pipe(
      switchMap(({ id }) =>
        typeof id === 'number'
          ? requestState(
              this.api.get<Purchase>('purchases/' + id),
              'Não foi possível carregar a compra.',
            )
          : of(null),
      ),
    ),
  );
  protected readonly products = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        requestState(this.catalog.all(true), 'Não foi possível carregar os nomes dos produtos.'),
      ),
    ),
  );
  private readonly productMap = computed(() => {
    const products = this.products();
    return new Map(
      products?.kind === 'ready' ? products.data.map((product) => [product.id, product]) : [],
    );
  });

  protected itemLabel(id: number): string {
    return productLabel(this.productMap().get(id), id);
  }

  protected partner(order: Purchase): string {
    return order.supplierName || (order.supplierId ? 'Fornecedor #' + order.supplierId : '—');
  }

  protected employee(order: Purchase): string {
    return order.employeeName || (order.employeeId ? 'Funcionário #' + order.employeeId : '—');
  }

  protected open(view: 'list' | 'new' | number): void {
    if (this.saving()) return;
    this.pendingAction.set(null);
    this.actionError.set('');
    this.success.set('');
    this.view.set(view);
  }

  protected created(order: Purchase): void {
    this.open(order.id);
    this.success.set('Compra registrada como pendente.');
    this.refresh();
  }

  protected refresh(): void {
    this.revision.update((value) => value + 1);
  }

  protected setAction(action: OrderAction | null): void {
    this.actionError.set('');
    this.pendingAction.set(action);
  }

  protected applyAction(order: Purchase, action: OrderAction): void {
    if (this.saving() || (action === 'delete' ? !this.canDelete() : order.status !== 'PENDENTE'))
      return;
    this.actionError.set('');
    this.saving.set(true);
    if (action === 'delete') {
      this.api
        .delete<PurchaseDeletion>('purchases/' + order.id)
        .pipe(
          takeUntilDestroyed(this.destroy),
          finalize(() => this.saving.set(false)),
        )
        .subscribe({
          next: (result) => {
            if (!result.success) {
              this.actionError.set(result.message || 'A API bloqueou a exclusão.');
              return;
            }
            this.saving.set(false);
            this.open('list');
            this.success.set(
              result.action === 'DEACTIVATED' ? 'Compra desativada.' : 'Compra excluída.',
            );
            this.refresh();
          },
          error: (error) =>
            this.actionError.set(apiError(error, 'Não foi possível excluir a compra.')),
        });
      return;
    }
    this.api
      .patch<Purchase>('purchases/' + action + '/' + order.id)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.setAction(null);
          this.success.set(
            action === 'confirm'
              ? 'Compra recebida. O estoque foi atualizado.'
              : 'Compra cancelada.',
          );
          this.refresh();
        },
        error: (error) =>
          this.actionError.set(apiError(error, 'Não foi possível atualizar a compra.')),
      });
  }
}
