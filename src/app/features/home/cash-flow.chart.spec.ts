import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { brl } from '../../shared/format';
import { CashFlowChart } from './cash-flow.chart';

describe('Gráfico de entradas e saídas', () => {
  it('soma vendas finalizadas e compras recebidas por período, sem separar forma de pagamento', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CashFlowChart);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    const year = new Date().getFullYear();
    http
      .expectOne((request) => request.url === '/api/sales')
      .flush({
        content: [
          {
            status: 'FINALIZADA',
            total: 100.5,
            createdAt: `${year}-01-01`,
            updatedAt: `${year}-02-02`,
            payments: [{ amount: 60 }, { amount: 40.5 }],
          },
          {
            status: 'FINALIZADA',
            total: 20,
            createdAt: `${year}-02-03`,
            updatedAt: `${year}-02-04`,
            payments: [{ amount: 20 }],
          },
          { status: 'PENDENTE', total: 500, createdAt: `${year}-02-05`, updatedAt: null },
          { status: 'CANCELADA', total: 10, createdAt: `${year}-02-06`, updatedAt: null },
        ],
        number: 0,
        size: 100,
        totalElements: 4,
        totalPages: 1,
      });
    const purchases = http.expectOne((request) => request.url === '/api/purchases');
    expect(purchases.request.params.get('includeInactive')).toBe('true');
    purchases.flush({
      content: [
        {
          status: 'RECEBIDA',
          total: 35.25,
          createdAt: `${year}-01-02`,
          updatedAt: `${year}-02-07`,
          active: false,
        },
        { status: 'PENDENTE', total: 50, createdAt: `${year}-02-08`, updatedAt: null },
        { status: 'CANCELADA', total: 30, createdAt: `${year}-02-09`, updatedAt: null },
      ],
      number: 0,
      size: 100,
      totalElements: 3,
      totalPages: 1,
    });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const plot = root.querySelector('.erp-cash-chart-plot')!;
    expect(
      Array.from(root.querySelectorAll('.erp-cash-chart-axis span'), (tick) =>
        tick.textContent?.trim(),
      ),
    ).toEqual(['0', '1000', '2000', '3000', '4000', '5000+']);
    expect(plot.querySelectorAll('line.erp-cash-grid')).toHaveLength(7);
    expect(plot.querySelectorAll('circle.erp-cash-income')).toHaveLength(12);
    const februaryIncome = plot.querySelectorAll('circle.erp-cash-income')[1];
    expect(Number(februaryIncome.getAttribute('cy'))).toBeCloseTo(190 - (120.5 / 5000) * 150);
    expect(plot.getAttribute('aria-label')).toContain(
      `Fev: entradas ${brl(120.5)}, saídas ${brl(35.25)}`,
    );
    expect(root.textContent).toContain(brl(120.5));
    expect(root.textContent).toContain(brl(35.25));
    expect(root.textContent).not.toContain('Considera vendas finalizadas');
    const februaryLine = Array.from(
      plot.querySelectorAll<SVGLineElement>('line.erp-cash-hit'),
    ).find((line) => line.textContent?.includes(`entradas ${brl(120.5)}`))!;
    februaryLine.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain(brl(120.5));
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain(brl(35.25));
    februaryLine.dispatchEvent(new Event('mouseleave'));
    fixture.detectChanges();
    expect(root.querySelector('[role="tooltip"]')).toBeNull();
    http.verify();
  });
});
