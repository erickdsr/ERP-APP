import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MonthlySalesChart } from './monthly-sales.chart';

describe('Gráfico de vendas mensais', () => {
  it('conta apenas vendas finalizadas do ano corrente em doze meses', () => {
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
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const plot = root.querySelector('.erp-sales-chart-plot')!;
    expect(plot.querySelectorAll('.erp-sales-chart-bar')).toHaveLength(12);
    expect(plot.getAttribute('aria-label')).toContain('Jan: 1');
    expect(plot.getAttribute('aria-label')).toContain('Dez: 1');
    expect(root.textContent).toContain('2 vendas finalizadas no ano');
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
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = (name: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>('.erp-sales-chart-controls button')).find(
        (element) => element.textContent?.trim() === name,
      )!;
    button('Semana').click();
    fixture.detectChanges();
    let plot = root.querySelector('.erp-sales-chart-plot')!;
    expect(plot.querySelectorAll('.erp-sales-chart-bar')).toHaveLength(7);
    expect(plot.getAttribute('aria-label')).toContain('Domingo');
    expect(root.textContent).toContain('2 vendas finalizadas na semana');

    button('Ano').click();
    fixture.detectChanges();
    plot = root.querySelector('.erp-sales-chart-plot')!;
    expect(plot.querySelectorAll('.erp-sales-chart-bar')).toHaveLength(
      today.getFullYear() - 2026 + 1,
    );
    const salesThisYear = [sunday, saturday].filter(
      (date) => date.getFullYear() === today.getFullYear(),
    ).length;
    expect(plot.getAttribute('aria-label')).toContain(`${today.getFullYear()}: ${salesThisYear}`);
    expect(root.textContent).toContain('Vendas por ano');
    http.verify();
  });
});
