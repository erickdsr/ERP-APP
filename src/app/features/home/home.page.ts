import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { roles, salesRoles, supplyRoles } from '../../core/auth/permissions';
import { CashFlowChart } from './cash-flow.chart';
import { MonthlySalesChart } from './monthly-sales.chart';
import { NotificationsPanel } from './notifications-panel';
import { RecentOrders } from './recent-orders';
import { RegistrationsOverview } from './registrations-overview';

@Component({
  selector: 'app-home-page',
  imports: [
    MonthlySalesChart,
    CashFlowChart,
    RecentOrders,
    RegistrationsOverview,
    NotificationsPanel,
  ],
  template: `
    <header class="erp-page-heading"><h1>Área de trabalho</h1></header>
    @if (canViewSales() || canViewPurchases()) {
      <div class="erp-home-grid" [class.erp-home-grid-with-charts]="canViewSalesChart()">
        @if (canViewSalesChart()) {
          <app-monthly-sales-chart />
          <app-cash-flow-chart />
        }
        <div class="erp-home-lower">
          <div class="erp-home-recent">
            @if (canViewSales()) {
              <app-recent-orders kind="sales" />
            }
            @if (canViewPurchases()) {
              <app-recent-orders kind="purchases" />
            }
          </div>
          <app-registrations-overview />
        </div>
        @if (canViewSalesChart()) {
          <app-notifications-panel />
        }
      </div>
    } @else {
      <app-registrations-overview />
    }
  `,
})
export class HomePage {
  private readonly auth = inject(AuthService);
  protected readonly canViewSalesChart = computed(() => this.auth.user()?.role === roles.manager);
  protected readonly canViewSales = computed(() =>
    salesRoles.some((role) => role === this.auth.user()?.role),
  );
  protected readonly canViewPurchases = computed(() =>
    supplyRoles.some((role) => role === this.auth.user()?.role),
  );
}
