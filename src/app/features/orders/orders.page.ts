import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, of, switchMap } from 'rxjs';
import { apiError, collectPages, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import { managementRoles } from '../../core/auth/permissions';
import { PageFooter } from '../../shared/page-footer';
import { FocusHeading } from '../../shared/focus-heading.directive';
import { brl, dateLabel, searchKey } from '../../shared/format';
import { ProductCatalog, productLabel } from '../products/product-catalog.service';
import { NamedRecord, Order, orderStatusLabels, PurchaseDeletion } from './order.models';
import { OrderForm } from './order-form';

type OrderAction = 'confirm' | 'cancel' | 'delete';
type OrderStatusFilter = 'all' | Order['status'];
type Visibility = 'active' | 'inactive' | 'all';
type OrderView = 'list' | 'new' | 'payment-methods' | number;

@Component({
  selector: 'app-orders-page',
  imports: [PageFooter, FormsModule, FocusHeading, OrderForm],
  templateUrl: './orders.page.html',
})
export class OrdersPage {
  private readonly api = inject(ErpApi);
  private readonly catalog = inject(ProductCatalog);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  protected readonly page = signal(0);
  private readonly revision = signal(0);
  protected readonly sale = inject(ActivatedRoute).snapshot.routeConfig?.path === 'vendas';
  protected readonly label = this.sale ? 'Venda' : 'Compra';
  protected readonly plural = this.sale ? 'Vendas' : 'Compras';
  protected readonly partnerLabel = this.sale ? 'Cliente' : 'Fornecedor';
  private readonly endpoint = this.sale ? 'sales' : 'purchases';

  protected readonly canDelete = computed(
    () => !this.sale && managementRoles.some((role) => role === this.auth.user()?.role),
  );
  protected readonly view = signal<OrderView>('list');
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
    page: this.page(),
    includeInactive: this.visibility() !== 'active',
    revision: this.revision(),
  }));
  protected readonly list = toSignal(
    toObservable(this.listQuery).pipe(
      switchMap(({ includeInactive, page }) =>
        requestState(
          this.api.page<Order>(
            this.endpoint,
            page,
            'createdAt,id,desc',
            this.sale ? {} : { includeInactive },
          ),
          this.sale
            ? 'Não foi possível carregar as vendas.'
            : 'Não foi possível carregar as compras.',
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } },
  );
  private readonly countsQuery = computed(() => ({
    includeInactive: this.visibility() !== 'active',
    revision: this.revision(),
  }));
  protected readonly counts = toSignal(
    toObservable(this.countsQuery).pipe(
      switchMap(({ includeInactive }) =>
        requestState(
          collectPages((page) =>
            this.api.page<Order>(
              this.endpoint,
              page,
              'createdAt,id,desc',
              this.sale ? {} : { includeInactive },
              100,
            ),
          ),
          'Não foi possível carregar os totais por status.',
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } },
  );
  protected readonly countSummary = computed(() => {
    const result = this.counts();
    if (result.kind !== 'ready') return null;
    const orders = result.data.filter(
      (order) =>
        this.sale || this.visibility() !== 'inactive' || ('active' in order && !order.active),
    );
    return {
      total: orders.length,
      completed: orders.filter((order) => order.status === (this.sale ? 'FINALIZADA' : 'RECEBIDA'))
        .length,
      pending: orders.filter((order) => order.status === 'PENDENTE').length,
      canceled: orders.filter((order) => order.status === 'CANCELADA').length,
    };
  });
  protected readonly rows = computed(() => {
    const result = this.list();
    if (result.kind !== 'ready') return [];
    const status = this.status();
    const visibility = this.visibility();
    const query = searchKey(this.query()).replace(/^#/, '');
    return result.data.content.filter(
      (order) =>
        (status === 'all' || status === order.status) &&
        (visibility === 'all' ||
          !('active' in order) ||
          order.active === (visibility === 'active')) &&
        searchKey([order.id, this.partner(order), this.employee(order)].join(' ')).includes(query),
    );
  });
  private readonly detailQuery = computed(() => ({ id: this.view(), revision: this.revision() }));
  protected readonly detail = toSignal(
    toObservable(this.detailQuery).pipe(
      switchMap(({ id }) =>
        typeof id === 'number'
          ? requestState(
              this.api.get<Order>(this.endpoint + '/' + id),
              this.sale
                ? 'Não foi possível carregar a venda.'
                : 'Não foi possível carregar a compra.',
            )
          : of(null),
      ),
    ),
  );
  private readonly hasDetail = computed(() => typeof this.view() === 'number');
  private readonly detailProductsQuery = computed(() => ({
    enabled: this.hasDetail(),
    revision: this.revision(),
  }));
  protected readonly products = toSignal(
    toObservable(this.detailProductsQuery).pipe(
      switchMap(({ enabled }) =>
        enabled
          ? requestState(this.catalog.all(true), 'Não foi possível carregar os nomes dos produtos.')
          : of(null),
      ),
    ),
  );
  private readonly needsMethods = computed(
    () => this.sale && (this.hasDetail() || this.view() === 'payment-methods'),
  );
  private readonly paymentMethodsQuery = computed(() => ({
    enabled: this.needsMethods(),
    revision: this.revision(),
  }));
  protected readonly methods = toSignal(
    toObservable(this.paymentMethodsQuery).pipe(
      switchMap(({ enabled }) =>
        enabled
          ? requestState(
              this.api.get<NamedRecord[]>('payment-methods'),
              'Não foi possível carregar as formas de pagamento.',
            )
          : of(null),
      ),
    ),
  );
  private readonly productMap = computed(() => {
    const products = this.products();
    return new Map(
      products?.kind === 'ready' ? products.data.map((product) => [product.id, product]) : [],
    );
  });
  private readonly methodMap = computed(() => {
    const methods = this.methods();
    return new Map(methods?.kind === 'ready' ? methods.data.map(({ id, name }) => [id, name]) : []);
  });

  protected itemLabel(id: number): string {
    return productLabel(this.productMap().get(id), id);
  }

  protected paymentLabel(id: number): string {
    return this.methodMap().get(id) ?? 'Forma de pagamento #' + id;
  }

  protected partner(order: Order): string {
    if ('payments' in order)
      return order.clientName || (order.clientId ? 'Cliente #' + order.clientId : '—');
    return order.supplierName || (order.supplierId ? 'Fornecedor #' + order.supplierId : '—');
  }

  protected employee(order: Order): string {
    return order.employeeName || (order.employeeId ? 'Funcionário #' + order.employeeId : '—');
  }

  protected open(view: OrderView): void {
    if (this.saving()) return;
    this.pendingAction.set(null);
    this.actionError.set('');
    this.success.set('');
    this.view.set(view);
  }

  protected created(order: Order): void {
    this.open(order.id);
    this.success.set(this.label + ' registrada como pendente.');
    this.refresh();
  }

  protected refresh(): void {
    this.revision.update((value) => value + 1);
  }

  protected setAction(action: OrderAction | null): void {
    this.actionError.set('');
    this.pendingAction.set(action);
  }

  protected applyAction(order: Order, action: OrderAction): void {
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
    const transition = this.sale && action === 'confirm' ? 'finalize' : action;
    this.api
      .patch<Order>(this.endpoint + '/' + transition + '/' + order.id)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.setAction(null);
          this.success.set(
            action === 'confirm'
              ? this.sale
                ? 'Venda finalizada. O estoque foi atualizado.'
                : 'Compra recebida. O estoque foi atualizado.'
              : this.label + ' cancelada.',
          );
          this.refresh();
        },
        error: (error) =>
          this.actionError.set(
            apiError(
              error,
              this.sale
                ? 'Não foi possível atualizar a venda.'
                : 'Não foi possível atualizar a compra.',
            ),
          ),
      });
  }
}
