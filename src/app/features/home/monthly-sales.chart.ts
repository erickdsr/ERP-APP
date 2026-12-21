import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { collectPages, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import type { Sale } from '../orders/order.models';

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
type Period = 'week' | 'month' | 'year';

interface ChartColumn {
  key: string;
  name: string;
  description: string;
  count: number;
  height: number;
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
        <h2 id="sales-chart-heading">{{ heading() }}</h2>
        <span class="erp-muted font-normal">{{ periodLabel() }}</span>
      </div>
      <div class="erp-sales-chart-controls" role="group" aria-label="Período do gráfico de vendas">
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
      @let result = sales();
      @if (result?.kind === 'loading') {
        <p class="erp-panel-body erp-muted" role="status">Consultando vendas…</p>
      } @else if (result?.kind === 'error') {
        <div class="erp-panel-body">
          <p class="erp-error" role="alert">{{ result?.message }}</p>
          <button class="erp-link mt-2" type="button" (click)="revision.update(nextRevision)">
            Atualizar
          </button>
        </div>
      } @else if (result?.kind === 'ready') {
        <div class="erp-sales-chart-body">
          <p class="erp-muted text-xs">Vendas finalizadas · quantidade</p>
          @let chartColumns = columns();
          <div
            class="erp-sales-chart-plot"
            role="img"
            [attr.aria-label]="chartDescription()"
            [style.--chart-columns]="chartColumns.length"
          >
            @for (column of chartColumns; track column.key) {
              <div class="erp-sales-chart-month">
                <div class="erp-sales-chart-track">
                  <span
                    class="erp-sales-chart-bar"
                    [style.height.%]="column.height"
                    [attr.title]="column.description + ': ' + column.count + ' vendas'"
                  ></span>
                </div>
                <span class="erp-sales-chart-label" [attr.title]="column.description">
                  <span>{{ column.name }}</span>
                  <span class="erp-sales-chart-count">{{ column.count }}</span>
                </span>
              </div>
            }
          </div>
          <p class="erp-muted text-xs">{{ total() }} vendas finalizadas {{ totalPeriodLabel() }}</p>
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
  protected readonly revision = signal(0);
  protected readonly nextRevision = (value: number) => value + 1;
  protected readonly heading = computed(
    () =>
      ({
        week: 'Vendas por dia',
        month: 'Vendas por mês',
        year: 'Vendas por ano',
      })[this.period()],
  );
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
  protected readonly totalPeriodLabel = computed(
    () =>
      ({
        week: 'na semana',
        month: 'no ano',
        year: `desde ${firstYear}`,
      })[this.period()],
  );
  protected readonly sales = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        requestState(
          collectPages((page) =>
            this.api.page<Pick<Sale, 'createdAt' | 'status'>>(
              'sales',
              page,
              'createdAt,id,desc',
              {},
              100,
            ),
          ),
          'Não foi possível carregar as vendas.',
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
    const counts = new Map(definitions.map(({ key }) => [key, 0]));
    const result = this.sales();
    if (result?.kind === 'ready') {
      for (const sale of result.data) {
        if (sale.status !== 'FINALIZADA') continue;
        const key =
          this.period() === 'week'
            ? sale.createdAt.slice(0, 10)
            : this.period() === 'month'
              ? sale.createdAt.slice(0, 7)
              : sale.createdAt.slice(0, 4);
        if (counts.has(key)) counts.set(key, counts.get(key)! + 1);
      }
    }
    const max = Math.max(1, ...counts.values());
    return definitions.map((definition) => ({
      ...definition,
      count: counts.get(definition.key)!,
      height: (counts.get(definition.key)! / max) * 100,
    }));
  });
  protected readonly total = computed(() =>
    this.columns().reduce((sum, column) => sum + column.count, 0),
  );
  protected readonly chartDescription = computed(
    () =>
      `${this.heading()}. Vendas finalizadas: ` +
      this.columns()
        .map((column) => `${column.description}: ${column.count}`)
        .join('; '),
  );
}
