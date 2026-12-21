import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MonthlySalesChart } from './monthly-sales.chart';

describe('Gráfico de vendas e compras', () => {
  it('conta vendas finalizadas e compras recebidas do ano corrente em pares mensais', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MonthlySalesChart);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    const year = new Date().getFullYear();
    const previousYear = year - 1;
    const first = http.expectOne((request) => request.url === '/api/sales');
    expect(first.request.params.get('page')).toBe('0');
    expect(first.request.params.get('size')).toBe('100');
    first.flush({
      content: [
        { createdAt: `${year}-01-02T10:00:00`, status: 'FINALIZADA' },
        { createdAt: `${year}-01-03T10:00:00`, status: 'CANCELADA' },
        { createdAt: `${previousYear}-12-01T10:00:00`, status: 'FINALIZADA' },
      ],
      number: 0,
      size: 100,
      totalElements: 4,
      totalPages: 2,
    });
    http
      .expectOne((request) => request.url === '/api/sales' && request.params.get('page') === '1')
      .flush({
        content: [{ createdAt: `${year}-12-20T10:00:00`, status: 'FINALIZADA' }],
        number: 1,
        size: 100,
        totalElements: 4,
        totalPages: 2,
      });
    const purchases = http.expectOne((request) => request.url === '/api/purchases');
    expect(purchases.request.params.get('includeInactive')).toBe('true');
    purchases.flush({
      content: [
        { createdAt: `${year}-01-04T10:00:00`, status: 'RECEBIDA' },
        { createdAt: `${year}-02-04T10:00:00`, status: 'PENDENTE' },
        { createdAt: `${previousYear}-12-01T10:00:00`, status: 'RECEBIDA' },
      ],
      number: 0,
      size: 100,
      totalElements: 3,
      totalPages: 1,
    });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const plot = root.querySelector('.erp-sales-chart-plot')!;
    expect(plot.querySelectorAll('.erp-order-chart-sale')).toHaveLength(12);
    expect(plot.querySelectorAll('.erp-order-chart-purchase')).toHaveLength(12);
    expect(root.querySelector('.erp-sales-chart-counts')).toBeNull();
    expect(
      Array.from(root.querySelectorAll('.erp-sales-chart-axis span'), (tick) => tick.textContent),
    ).toEqual(['0', '50', '100', '150', '200', '300+']);
    const tickPositions = Array.from(
      root.querySelectorAll<HTMLElement>('.erp-sales-chart-axis span'),
      (tick) => parseFloat(tick.style.bottom),
    );
    for (let index = 1; index < tickPositions.length; index++) {
      expect(tickPositions[index] - tickPositions[index - 1]).toBeCloseTo((30 / 194) * 100);
    }
    expect(plot.getAttribute('aria-label')).toContain('Jan: vendas 1, compras 1');
    expect(plot.getAttribute('aria-label')).toContain('Dez: vendas 1, compras 0');
    expect(root.querySelector('#sales-chart-heading')?.textContent).toBe('Vendas e compras');
    expect(
      Array.from(root.querySelectorAll('.erp-chart-totals dt'), (item) => item.textContent?.trim()),
    ).toEqual(['vendas:', 'compras:']);
    expect(
      Array.from(root.querySelectorAll('.erp-chart-totals dd'), (item) => item.textContent?.trim()),
    ).toEqual(['2', '1']);
    const january = plot.querySelector('.erp-sales-chart-month')!;
    expect((january.querySelector('.erp-order-chart-sale') as HTMLElement).style.height).toBe(
      '0.4%',
    );
    january.querySelector('.erp-order-chart-sale')!.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain('Vendas finalizadas: 1');
    january.querySelector('.erp-order-chart-purchase')!.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain('Compras recebidas: 1');
    http.verify();
  });

  it('alterna entre os sete dias da semana e os totais anuais sem nova consulta', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MonthlySalesChart);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    const today = new Date();
    const sunday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - today.getDay(),
    );
    const saturday = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + 6);
    const key = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    http
      .expectOne((request) => request.url === '/api/sales')
      .flush({
        content: [
          { createdAt: `${key(sunday)}T10:00:00`, status: 'FINALIZADA' },
          { createdAt: `${key(saturday)}T10:00:00`, status: 'FINALIZADA' },
          { createdAt: '2025-05-01T10:00:00', status: 'FINALIZADA' },
        ],
        number: 0,
        size: 100,
        totalElements: 3,
        totalPages: 1,
      });
    http
      .expectOne((request) => request.url === '/api/purchases')
      .flush({
        content: [
          { createdAt: `${key(sunday)}T10:00:00`, status: 'RECEBIDA' },
          { createdAt: `${key(saturday)}T10:00:00`, status: 'CANCELADA' },
        ],
        number: 0,
        size: 100,
        totalElements: 2,
        totalPages: 1,
      });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = (name: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>('.erp-sales-chart-controls button')).find(
        (element) => element.textContent?.trim() === name,
      )!;
    button('Semana').click();
    fixture.detectChanges();
    let plot = root.querySelector('.erp-sales-chart-plot')!;
    expect(plot.querySelectorAll('.erp-sales-chart-bar')).toHaveLength(14);
    expect(plot.getAttribute('aria-label')).toContain('Domingo');
    expect(
      Array.from(root.querySelectorAll('.erp-chart-totals dd'), (item) => item.textContent?.trim()),
    ).toEqual(['2', '1']);

    button('Ano').click();
    fixture.detectChanges();
    plot = root.querySelector('.erp-sales-chart-plot')!;
    expect(plot.querySelectorAll('.erp-sales-chart-bar')).toHaveLength(
      (today.getFullYear() - 2026 + 1) * 2,
    );
    const salesThisYear = [sunday, saturday].filter(
      (date) => date.getFullYear() === today.getFullYear(),
    ).length;
    const purchasesThisYear = sunday.getFullYear() === today.getFullYear() ? 1 : 0;
    expect(plot.getAttribute('aria-label')).toContain(
      `${today.getFullYear()}: vendas ${salesThisYear}, compras ${purchasesThisYear}`,
    );
    expect(root.querySelector('#sales-chart-heading')?.textContent).toBe('Vendas e compras');
    http.verify();
  });
});
