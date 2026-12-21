import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { forkJoin, switchMap } from 'rxjs';
import { collectPages, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { brl } from '../../shared/format';
import type { Purchase, Sale } from '../orders/order.models';

const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const weekdays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const fullWeekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const firstYear = 2026;
const axisMaximum = 5000;
const axisTicks = [0, 1000, 2000, 3000, 4000, 5000].map((value) => {
  const y = 190 - (value / axisMaximum) * 150;
  return {
    label: value === axisMaximum ? '5000+' : String(value),
    y,
    position: (y / 194) * 100,
  };
});
type Period = 'week' | 'month' | 'year';
type FinancialSale = Pick<Sale, 'status' | 'total' | 'createdAt' | 'updatedAt'>;
type FinancialPurchase = Pick<Purchase, 'status' | 'total' | 'createdAt' | 'updatedAt'>;

interface Point {
  key: string;
  label: string;
  description: string;
  income: number;
  expense: number;
  x: number;
  incomeY: number;
  expenseY: number;
}

interface HitSegment {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  point: Point;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shortDate(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

@Component({
  selector: 'app-cash-flow-chart',
  template: `
    <section class="erp-panel erp-cash-chart" aria-labelledby="cash-chart-heading">
      <div class="erp-panel-heading erp-sales-chart-heading">
        <h2 id="cash-chart-heading">Entradas e saídas</h2>
        <span class="erp-muted font-normal">{{ periodLabel() }}</span>
      </div>
      <div class="erp-sales-chart-controls" role="group" aria-label="Período do gráfico financeiro">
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
      @let result = movements();
      @if (result?.kind === 'loading') {
        <p class="erp-panel-body erp-muted" role="status">Consultando valores…</p>
      } @else if (result?.kind === 'error') {
        <div class="erp-panel-body">
          <p class="erp-error" role="alert">{{ result?.message }}</p>
          <button class="erp-link mt-2" type="button" (click)="revision.update(nextRevision)">
            Atualizar
          </button>
        </div>
      } @else if (result?.kind === 'ready') {
        <div class="erp-sales-chart-body">
          <div class="erp-cash-chart-legend" aria-hidden="true">
            <span><i class="erp-cash-income"></i>Entradas</span>
            <span><i class="erp-cash-expense"></i>Saídas</span>
          </div>
          @let chartPoints = points();
          <div class="erp-cash-chart-graph">
            <div class="erp-cash-chart-axis" aria-hidden="true">
              @for (tick of axisTicks; track tick.label) {
                <span [style.top.%]="tick.position">{{ tick.label }}</span>
              }
            </div>
            <div class="erp-cash-chart-main">
              <div class="erp-cash-chart-visual">
                <svg
                  class="erp-cash-chart-plot"
                  viewBox="0 0 600 194"
                  preserveAspectRatio="none"
                  role="img"
                  [attr.aria-label]="description()"
                >
                  <line x1="20" y1="40" x2="20" y2="190" class="erp-cash-grid" />
                  @for (tick of axisTicks; track tick.label) {
                    <line
                      x1="20"
                      [attr.y1]="tick.y"
                      x2="580"
                      [attr.y2]="tick.y"
                      class="erp-cash-grid"
                    />
                  }
                  <polyline class="erp-cash-line erp-cash-income" [attr.points]="incomeLine()" />
                  <polyline class="erp-cash-line erp-cash-expense" [attr.points]="expenseLine()" />
                  @for (segment of hitSegments(); track segment.key) {
                    <line
                      class="erp-cash-hit"
                      [attr.x1]="segment.x1"
                      [attr.y1]="segment.y1"
                      [attr.x2]="segment.x2"
                      [attr.y2]="segment.y2"
                      (mouseenter)="hovered.set(segment.point)"
                      (mouseleave)="hovered.set(null)"
                    >
                      <title>
                        {{ segment.point.description }}: entradas
                        {{ brl(segment.point.income / 100) }}, saídas
                        {{ brl(segment.point.expense / 100) }}
                      </title>
                    </line>
                  }
                  @for (point of chartPoints; track point.key) {
                    <circle
                      class="erp-cash-dot erp-cash-income"
                      [attr.cx]="point.x"
                      [attr.cy]="point.incomeY"
                      r="4"
                      tabindex="0"
                      (mouseenter)="hovered.set(point)"
                      (mouseleave)="hovered.set(null)"
                      (focus)="hovered.set(point)"
                      (blur)="hovered.set(null)"
                    >
                      <title>{{ point.description }}: entradas {{ brl(point.income / 100) }}</title>
                    </circle>
                    <circle
                      class="erp-cash-dot erp-cash-expense"
                      [attr.cx]="point.x"
                      [attr.cy]="point.expenseY"
                      r="4"
                      tabindex="0"
                      (mouseenter)="hovered.set(point)"
                      (mouseleave)="hovered.set(null)"
                      (focus)="hovered.set(point)"
                      (blur)="hovered.set(null)"
                    >
                      <title>{{ point.description }}: saídas {{ brl(point.expense / 100) }}</title>
                    </circle>
                  }
                </svg>
                @if (hovered(); as point) {
                  <div class="erp-cash-tooltip" role="tooltip">
                    <strong>{{ point.description }}</strong>
                    <span>Entradas: {{ brl(point.income / 100) }}</span>
                    <span>Saídas: {{ brl(point.expense / 100) }}</span>
                  </div>
                }
              </div>
              <div
                class="erp-cash-chart-labels"
                [style.--chart-columns]="chartPoints.length"
                aria-hidden="true"
              >
                @for (point of chartPoints; track point.key) {
                  <span [attr.title]="point.description">{{ point.label }}</span>
                }
              </div>
            </div>
          </div>
          <dl class="erp-chart-totals">
            <div>
              <dt>Entradas</dt>
              <dd>{{ brl(incomeTotal() / 100) }}</dd>
            </div>
            <div>
              <dt>Saídas</dt>
              <dd>{{ brl(expenseTotal() / 100) }}</dd>
            </div>
          </dl>
        </div>
      }
    </section>
  `,
})
export class CashFlowChart {
  private readonly api = inject(ErpApi);
  private readonly today = new Date();
  private readonly year = this.today.getFullYear();
  private readonly weekStart = new Date(
    this.year,
    this.today.getMonth(),
    this.today.getDate() - this.today.getDay(),
  );
  protected readonly brl = brl;
  protected readonly axisTicks = axisTicks;
  protected readonly period = signal<Period>('month');
  protected readonly hovered = signal<Point | null>(null);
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
  protected readonly movements = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        requestState(
          forkJoin({
            sales: collectPages((page) =>
              this.api.page<FinancialSale>('sales', page, 'createdAt,id,desc', {}, 100),
            ),
            purchases: collectPages((page) =>
              this.api.page<FinancialPurchase>(
                'purchases',
                page,
                'createdAt,id,desc',
                { includeInactive: true },
                100,
              ),
            ),
          }),
          'Não foi possível carregar as entradas e saídas.',
        ),
      ),
    ),
  );
  private readonly definitions = computed(() => {
    if (this.period() === 'week')
      return weekdays.map((label, index) => {
        const date = new Date(
          this.weekStart.getFullYear(),
          this.weekStart.getMonth(),
          this.weekStart.getDate() + index,
        );
        return {
          key: dateKey(date),
          label,
          description: `${fullWeekdays[index]}, ${shortDate(date)}`,
        };
      });
    if (this.period() === 'month')
      return months.map((label, index) => ({
        key: `${this.year}-${String(index + 1).padStart(2, '0')}`,
        label,
        description: label,
      }));
    return Array.from({ length: this.year - firstYear + 1 }, (_, index) => {
      const year = String(firstYear + index);
      return { key: year, label: year, description: year };
    });
  });
  protected readonly points = computed<Point[]>(() => {
    const definitions = this.definitions();
    const totals = new Map(definitions.map(({ key }) => [key, { income: 0, expense: 0 }]));
    const result = this.movements();
    const keyFor = (date: string) =>
      this.period() === 'week'
        ? date.slice(0, 10)
        : this.period() === 'month'
          ? date.slice(0, 7)
          : date.slice(0, 4);
    if (result?.kind === 'ready') {
      for (const sale of result.data.sales) {
        if (sale.status !== 'FINALIZADA') continue;
        const bucket = totals.get(keyFor(sale.updatedAt ?? sale.createdAt));
        if (bucket && Number.isFinite(sale.total)) bucket.income += Math.round(sale.total * 100);
      }
      for (const purchase of result.data.purchases) {
        if (purchase.status !== 'RECEBIDA') continue;
        const bucket = totals.get(keyFor(purchase.updatedAt ?? purchase.createdAt));
        if (bucket && purchase.total !== null && Number.isFinite(purchase.total))
          bucket.expense += Math.round(purchase.total * 100);
      }
    }
    return definitions.map((definition, index) => {
      const { income, expense } = totals.get(definition.key)!;
      return {
        ...definition,
        income,
        expense,
        x: definitions.length === 1 ? 300 : 20 + (index * 560) / (definitions.length - 1),
        incomeY: 190 - Math.min(income / 100 / axisMaximum, 1) * 150,
        expenseY: 190 - Math.min(expense / 100 / axisMaximum, 1) * 150,
      };
    });
  });
  protected readonly incomeLine = computed(() =>
    this.points()
      .map(({ x, incomeY }) => `${x},${incomeY}`)
      .join(' '),
  );
  protected readonly expenseLine = computed(() =>
    this.points()
      .map(({ x, expenseY }) => `${x},${expenseY}`)
      .join(' '),
  );
  protected readonly hitSegments = computed<HitSegment[]>(() => {
    const points = this.points();
    const segments: HitSegment[] = [];
    for (let index = 0; index < points.length - 1; index++) {
      const start = points[index];
      const end = points[index + 1];
      const middleX = (start.x + end.x) / 2;
      for (const series of ['income', 'expense'] as const) {
        const startY = series === 'income' ? start.incomeY : start.expenseY;
        const endY = series === 'income' ? end.incomeY : end.expenseY;
        const middleY = (startY + endY) / 2;
        segments.push({
          key: `${series}-${index}-start`,
          x1: start.x,
          y1: startY,
          x2: middleX,
          y2: middleY,
          point: start,
        });
        segments.push({
          key: `${series}-${index}-end`,
          x1: middleX,
          y1: middleY,
          x2: end.x,
          y2: endY,
          point: end,
        });
      }
    }
    return segments;
  });
  protected readonly incomeTotal = computed(() =>
    this.points().reduce((sum, point) => sum + point.income, 0),
  );
  protected readonly expenseTotal = computed(() =>
    this.points().reduce((sum, point) => sum + point.expense, 0),
  );
  protected readonly description = computed(() =>
    this.points()
      .map(
        (point) =>
          `${point.description}: entradas ${brl(point.income / 100)}, saídas ${brl(point.expense / 100)}`,
      )
      .join('; '),
  );
}
