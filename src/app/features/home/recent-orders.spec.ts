import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RecentOrders } from './recent-orders';

describe('Últimos pedidos da área de trabalho', () => {
  function render(kind: 'sales' | 'purchases') {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(RecentOrders);
    fixture.componentRef.setInput('kind', kind);
    fixture.detectChanges();
    return {
      fixture,
      root: fixture.nativeElement as HTMLElement,
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('consulta as cinco vendas mais recentes e exibe os registros retornados', () => {
    const { fixture, root, http } = render('sales');
    const request = http.expectOne((req) => req.url === '/api/sales');
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('5');
    expect(request.request.params.get('sort')).toBe('createdAt,id,desc');
    request.flush({
      content: Array.from({ length: 5 }, (_, index) => ({
        id: 10 - index,
        clientName: `Cliente ${index + 1}`,
        status: 'FINALIZADA',
        total: 10 + index,
        createdAt: `2026-12-${String(20 - index).padStart(2, '0')}T10:00:00Z`,
      })),
      number: 0,
      size: 5,
      totalElements: 8,
      totalPages: 2,
    });
    fixture.detectChanges();
    expect(root.querySelectorAll('.erp-recent-list li')).toHaveLength(5);
    expect(root.querySelector('.erp-recent-list li')?.textContent).toContain('Cliente 1');
    expect(root.querySelector('a[href="/vendas"]')).not.toBeNull();
    http.verify();
  });

  it('inclui compras inativas e informa quando ainda não há registros', () => {
    const { fixture, root, http } = render('purchases');
    const request = http.expectOne((req) => req.url === '/api/purchases');
    expect(request.request.params.get('includeInactive')).toBe('true');
    request.flush({ content: [], number: 0, size: 5, totalElements: 0, totalPages: 0 });
    fixture.detectChanges();
    expect(root.textContent).toContain('Nenhuma compra registrada.');
    expect(root.querySelector('a[href="/compras"]')).not.toBeNull();
    http.verify();
  });
});
