import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { forkJoin, switchMap } from 'rxjs';
import { collectPages, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import type { Purchase, Sale } from '../orders/order.models';

const monthNames = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];
const weekDays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const fullWeekDays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const firstYear = 2026;
const axisMaximum = 300;
const axisTicks = [0, 50, 100, 150, 200, 300].map((value, index) => ({
  label: value === 300 ? '300+' : String(value),
  position: ((4 + index * 30) / 194) * 100,
}));

function barHeight(count: number): number {
  const value = Math.min(count, axisMaximum);
  return value <= 200 ? (value / 200) * 80 : 80 + ((value - 200) / 100) * 20;
}
type Period = 'week' | 'month' | 'year';

interface HoveredBar {
  description: string;
  label: string;
  count: number;
}

interface ChartColumn {
  key: string;
  name: string;
  description: string;
  salesCount: number;
  purchasesCount: number;
  salesHeight: number;
  purchasesHeight: number;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shortDate(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

@Component({
  selector: 'app-monthly-sales-chart',
  template: `
    <section class="erp-panel erp-sales-chart" aria-labelledby="sales-chart-heading">
      <div class="erp-panel-heading erp-sales-chart-heading">
        <h2 id="sales-chart-heading">Vendas e compras</h2>
        <span class="erp-muted font-normal">{{ periodLabel() }}</span>
      </div>
      <div
        class="erp-sales-chart-controls"
        role="group"
        aria-label="Período do gráfico de vendas e compras"
      >
        <button
          type="button"
          [attr.aria-pressed]="period() === 'week'"
          (click)="period.set('week')"
        >
          Semana
        </button>
        <button
          type="button"
          [attr.aria-pressed]="period() === 'month'"
          (click)="period.set('month')"
        >
          Mês
        </button>
        <button
          type="button"
          [attr.aria-pressed]="period() === 'year'"
          (click)="period.set('year')"
        >
          Ano
        </button>
      </div>
      @let result = orders();
      @if (result?.kind === 'loading') {
        <p class="erp-panel-body erp-muted" role="status">Consultando vendas e compras…</p>
      } @else if (result?.kind === 'error') {
        <div class="erp-panel-body">
          <p class="erp-error" role="alert">{{ result?.message }}</p>
          <button class="erp-link mt-2" type="button" (click)="revision.update(nextRevision)">
            Atualizar
          </button>
        </div>
      } @else if (result?.kind === 'ready') {
        <div class="erp-sales-chart-body">
          <div class="erp-order-chart-legend" aria-hidden="true">
            <span><i class="erp-order-chart-sale"></i>Vendas finalizadas</span>
            <span><i class="erp-order-chart-purchase"></i>Compras recebidas</span>
          </div>
          @let chartColumns = columns();
          <div class="erp-sales-chart-graph">
            <div class="erp-sales-chart-axis" aria-hidden="true">
              @for (tick of axisTicks; track tick.label) {
                <span [style.bottom.%]="tick.position">{{ tick.label }}</span>
              }
            </div>
            <div
              class="erp-sales-chart-plot"
              role="img"
              [attr.aria-label]="chartDescription()"
              [style.--chart-columns]="chartColumns.length"
            >
              <div class="erp-sales-chart-grid" aria-hidden="true">
                @for (tick of axisTicks; track tick.label) {
                  <span [style.bottom.%]="tick.position"></span>
                }
              </div>
              @for (column of chartColumns; track column.key) {
                <div class="erp-sales-chart-month">
                  <div class="erp-sales-chart-track">
                    <span
                      class="erp-sales-chart-bar erp-order-chart-sale"
                      [style.height.%]="column.salesHeight"
                      tabindex="0"
                      [attr.aria-label]="
                        column.description + ' · Vendas finalizadas: ' + column.salesCount
                      "
                      (mouseenter)="
                        hovered.set({
                          description: column.description,
                          label: 'Vendas finalizadas',
                          count: column.salesCount,
                        })
                      "
                      (mouseleave)="hovered.set(null)"
                      (focus)="
                        hovered.set({
                          description: column.description,
                          label: 'Vendas finalizadas',
                          count: column.salesCount,
                        })
                      "
                      (blur)="hovered.set(null)"
                    ></span>
                    <span
                      class="erp-sales-chart-bar erp-order-chart-purchase"
                      [style.height.%]="column.purchasesHeight"
                      tabindex="0"
                      [attr.aria-label]="
                        column.description + ' · Compras recebidas: ' + column.purchasesCount
                      "
                      (mouseenter)="
                        hovered.set({
                          description: column.description,
                          label: 'Compras recebidas',
                          count: column.purchasesCount,
                        })
                      "
                      (mouseleave)="hovered.set(null)"
                      (focus)="
                        hovered.set({
                          description: column.description,
                          label: 'Compras recebidas',
                          count: column.purchasesCount,
                        })
                      "
                      (blur)="hovered.set(null)"
                    ></span>
                  </div>
                  <span class="erp-sales-chart-label" [attr.title]="column.description">{{
                    column.name
                  }}</span>
                </div>
              }
            </div>
            @if (hovered(); as bar) {
              <div class="erp-sales-chart-tooltip" role="tooltip">
                <strong>{{ bar.description }}</strong>
                <span>{{ bar.label }}: {{ bar.count }}</span>
              </div>
            }
          </div>
          <dl class="erp-chart-totals">
            <div>
              <dt>vendas:</dt>
              <dd>{{ totalSales() }}</dd>
            </div>
            <div>
              <dt>compras:</dt>
              <dd>{{ totalPurchases() }}</dd>
            </div>
          </dl>
        </div>
      }
    </section>
  `,
})
export class MonthlySalesChart {
  private readonly api = inject(ErpApi);
  private readonly today = new Date();
  private readonly year = this.today.getFullYear();
  private readonly weekStart = new Date(
    this.today.getFullYear(),
    this.today.getMonth(),
    this.today.getDate() - this.today.getDay(),
  );
  protected readonly period = signal<Period>('month');
  protected readonly hovered = signal<HoveredBar | null>(null);
  protected readonly axisTicks = axisTicks;
  protected readonly revision = signal(0);
  protected readonly nextRevision = (value: number) => value + 1;
  protected readonly periodLabel = computed(() => {
    if (this.period() === 'month') return String(this.year);
    if (this.period() === 'year') return `Desde ${firstYear}`;
    const end = new Date(
      this.weekStart.getFullYear(),
      this.weekStart.getMonth(),
      this.weekStart.getDate() + 6,
    );
    return `${shortDate(this.weekStart)} a ${shortDate(end)}`;
  });
  protected readonly orders = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        requestState(
          forkJoin({
            sales: collectPages((page) =>
              this.api.page<Pick<Sale, 'createdAt' | 'status'>>(
                'sales',
                page,
                'createdAt,id,desc',
                {},
                100,
              ),
            ),
            purchases: collectPages((page) =>
              this.api.page<Pick<Purchase, 'createdAt' | 'status'>>(
                'purchases',
                page,
                'createdAt,id,desc',
                { includeInactive: true },
                100,
              ),
            ),
          }),
          'Não foi possível carregar as vendas e compras.',
        ),
      ),
    ),
  );
  private readonly definitions = computed(() => {
    if (this.period() === 'week') {
      return weekDays.map((name, index) => {
        const date = new Date(
          this.weekStart.getFullYear(),
          this.weekStart.getMonth(),
          this.weekStart.getDate() + index,
        );
        return {
          key: dateKey(date),
          name,
          description: `${fullWeekDays[index]}, ${shortDate(date)}`,
        };
      });
    }
    if (this.period() === 'month') {
      return monthNames.map((name, index) => ({
        key: `${this.year}-${String(index + 1).padStart(2, '0')}`,
        name,
        description: name,
      }));
    }
    return Array.from({ length: this.year - firstYear + 1 }, (_, index) => {
      const year = String(firstYear + index);
      return { key: year, name: year, description: year };
    });
  });
  protected readonly columns = computed<ChartColumn[]>(() => {
    const definitions = this.definitions();
    const counts = new Map(definitions.map(({ key }) => [key, { sales: 0, purchases: 0 }]));
    const result = this.orders();
    if (result?.kind === 'ready') {
      for (const sale of result.data.sales) {
        if (sale.status !== 'FINALIZADA') continue;
        const key =
          this.period() === 'week'
            ? sale.createdAt.slice(0, 10)
            : this.period() === 'month'
              ? sale.createdAt.slice(0, 7)
              : sale.createdAt.slice(0, 4);
        const bucket = counts.get(key);
        if (bucket) bucket.sales++;
      }
      for (const purchase of result.data.purchases) {
        if (purchase.status !== 'RECEBIDA') continue;
        const key =
          this.period() === 'week'
            ? purchase.createdAt.slice(0, 10)
            : this.period() === 'month'
              ? purchase.createdAt.slice(0, 7)
              : purchase.createdAt.slice(0, 4);
        const bucket = counts.get(key);
        if (bucket) bucket.purchases++;
      }
    }
    return definitions.map((definition) => {
      const { sales, purchases } = counts.get(definition.key)!;
      return {
        ...definition,
        salesCount: sales,
        purchasesCount: purchases,
        salesHeight: barHeight(sales),
        purchasesHeight: barHeight(purchases),
      };
    });
  });
  protected readonly totalSales = computed(() =>
    this.columns().reduce((sum, column) => sum + column.salesCount, 0),
  );
  protected readonly totalPurchases = computed(() =>
    this.columns().reduce((sum, column) => sum + column.purchasesCount, 0),
  );
  protected readonly chartDescription = computed(
    () =>
      'Vendas e compras: ' +
      this.columns()
        .map(
          (column) =>
            `${column.description}: vendas ${column.salesCount}, compras ${column.purchasesCount}`,
        )
        .join('; '),
  );
}
