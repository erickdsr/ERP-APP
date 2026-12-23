import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  LucideDynamicIcon,
  LucidePackage,
  LucideShoppingBag,
  LucideShoppingCart,
} from '@lucide/angular';
import { forkJoin, map, switchMap } from 'rxjs';
import { collectPages, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { ProductCatalog, productLabel } from '../products/product-catalog.service';
import type { Purchase, Sale } from '../orders/order.models';

interface StockRecord {
  id: number;
  productId: number;
  quantity: number;
  minQuantity: number;
}

interface Notification {
  key: string;
  title: string;
  detail: string;
  link: string;
  icon: typeof LucidePackage.icon;
}

@Component({
  selector: 'app-notifications-panel',
  imports: [RouterLink, LucideDynamicIcon],
  template: `
    <section class="erp-panel erp-notifications-card" aria-labelledby="notifications-heading">
      <div class="erp-panel-heading">
        <h2 id="notifications-heading">Notificações</h2>
      </div>
      @let result = notifications();
      @if (result?.kind === 'loading') {
        <p class="erp-panel-body erp-muted" role="status">Consultando notificações…</p>
      } @else if (result?.kind === 'error') {
        <div class="erp-panel-body">
          <p class="erp-error" role="alert">{{ result?.message }}</p>
          <button class="erp-link mt-2" type="button" (click)="revision.update(nextRevision)">
            Tentar novamente
          </button>
        </div>
      } @else if (result?.kind === 'ready') {
        @if (result.data.length) {
          <ul class="erp-notification-list" aria-label="Alertas de estoque e pedidos pendentes">
            @for (notice of result.data; track notice.key) {
              <li>
                <a class="erp-notification-link" [routerLink]="notice.link">
                  <svg [lucideIcon]="notice.icon" [size]="18" aria-hidden="true"></svg>
                  <span>
                    <strong>{{ notice.title }}</strong>
                    <span class="erp-muted">{{ notice.detail }}</span>
                  </span>
                </a>
              </li>
            }
          </ul>
        } @else {
          <p class="erp-panel-body erp-notification-empty erp-muted" role="status">
            Nenhuma notificação no momento.
          </p>
        }
      }
    </section>
  `,
})
export class NotificationsPanel {
  private readonly api = inject(ErpApi);
  private readonly catalog = inject(ProductCatalog);
  protected readonly revision = signal(0);
  protected readonly nextRevision = (value: number) => value + 1;
  protected readonly notifications = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        requestState(
          forkJoin({
            stock: collectPages((page) =>
              this.api.page<StockRecord>('stock', page, 'id,asc', {}, 100),
            ),
            products: this.catalog.all(true),
            sales: collectPages((page) =>
              this.api.page<Pick<Sale, 'id' | 'clientName' | 'status'>>(
                'sales',
                page,
                'createdAt,id,desc',
                {},
                100,
              ),
            ),
            purchases: collectPages((page) =>
              this.api.page<Pick<Purchase, 'id' | 'supplierName' | 'status' | 'active'>>(
                'purchases',
                page,
                'createdAt,id,desc',
                { includeInactive: true },
                100,
              ),
            ),
          }).pipe(
            map(({ stock, products, sales, purchases }): Notification[] => {
              const productMap = new Map(products.map((product) => [product.id, product]));
              const stockNotices = stock
                .filter(({ quantity, minQuantity }) => quantity <= 0 || quantity < minQuantity)
                .sort(
                  (a, b) =>
                    Number(a.quantity > 0) - Number(b.quantity > 0) || a.quantity - b.quantity,
                )
                .map((row) => ({
                  key: `stock-${row.id}`,
                  title: row.quantity <= 0 ? 'Estoque zerado' : 'Estoque abaixo do mínimo',
                  detail: `${productLabel(productMap.get(row.productId), row.productId)} · Saldo ${row.quantity} · Mínimo ${row.minQuantity}`,
                  link: '/estoque',
                  icon: LucidePackage.icon,
                }));
              const saleNotices = sales
                .filter((sale) => sale.status === 'PENDENTE')
                .map((sale) => ({
                  key: `sale-${sale.id}`,
                  title: `Venda #${sale.id} pendente`,
                  detail: sale.clientName || 'Cliente não informado',
                  link: '/vendas',
                  icon: LucideShoppingCart.icon,
                }));
              const purchaseNotices = purchases
                .filter((purchase) => purchase.active && purchase.status === 'PENDENTE')
                .map((purchase) => ({
                  key: `purchase-${purchase.id}`,
                  title: `Compra #${purchase.id} pendente`,
                  detail: purchase.supplierName || 'Fornecedor não informado',
                  link: '/compras',
                  icon: LucideShoppingBag.icon,
                }));
              return [...stockNotices, ...saleNotices, ...purchaseNotices];
            }),
          ),
          'Não foi possível carregar as notificações.',
        ),
      ),
    ),
  );
}
