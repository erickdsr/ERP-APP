import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificationsPanel } from './notifications-panel';

describe('Notificações da área de trabalho', () => {
  it('mostra estoque zerado ou abaixo do mínimo e pedidos pendentes ativos', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(NotificationsPanel);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    http
      .expectOne((request) => request.url === '/api/stock')
      .flush({
        content: [
          { id: 1, productId: 10, quantity: 0, minQuantity: 0 },
          { id: 2, productId: 11, quantity: 2, minQuantity: 5 },
          { id: 3, productId: 12, quantity: 8, minQuantity: 5 },
        ],
        number: 0,
        size: 100,
        totalElements: 3,
        totalPages: 1,
      });
    http
      .expectOne((request) => request.url === '/api/products')
      .flush({
        content: [
          { id: 10, name: 'Peça A', partNumber: 'A', status: true },
          { id: 11, name: 'Peça B', partNumber: 'B', status: true },
        ],
        number: 0,
        size: 100,
        totalElements: 2,
        totalPages: 1,
      });
    http
      .expectOne((request) => request.url === '/api/sales')
      .flush({
        content: [
          { id: 4, clientName: 'Ana', status: 'PENDENTE' },
          { id: 5, clientName: 'Bia', status: 'FINALIZADA' },
        ],
        number: 0,
        size: 100,
        totalElements: 2,
        totalPages: 1,
      });
    const purchases = http.expectOne((request) => request.url === '/api/purchases');
    expect(purchases.request.params.get('includeInactive')).toBe('true');
    purchases.flush({
      content: [
        { id: 6, supplierName: 'Fornecedor X', status: 'PENDENTE', active: true },
        { id: 7, supplierName: 'Fornecedor Y', status: 'PENDENTE', active: false },
        { id: 8, supplierName: 'Fornecedor Z', status: 'RECEBIDA', active: true },
      ],
      number: 0,
      size: 100,
      totalElements: 3,
      totalPages: 1,
    });
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const notices = Array.from(root.querySelectorAll('.erp-notification-link'));
    expect(notices).toHaveLength(4);
    expect(notices.map((notice) => notice.textContent?.trim())).toEqual([
      expect.stringContaining('Estoque zerado'),
      expect.stringContaining('Estoque abaixo do mínimo'),
      expect.stringContaining('Venda #4 pendente'),
      expect.stringContaining('Compra #6 pendente'),
    ]);
    expect(notices[0].textContent).toContain('Peça A');
    expect(notices[1].textContent).toContain('Peça B');
    expect(notices.map((notice) => notice.getAttribute('href'))).toEqual([
      '/estoque',
      '/estoque',
      '/vendas',
      '/compras',
    ]);
    http.verify();
  });
});
