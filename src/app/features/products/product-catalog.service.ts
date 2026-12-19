import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { collectPages, ErpApi } from '../../core/api/erp-api.service';

export interface ProductOption {
  id: number;
  name: string;
  partNumber: string;
  salePrice: number;
  costPrice: number | null;
  unit: string;
  status: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProductCatalog {
  private readonly api = inject(ErpApi);

  list<T = ProductOption>(query: {
    page: number;
    size: number;
    sort: string;
    includeInactive: boolean;
  }) {
    const { page, sort, size, includeInactive } = query;
    return this.api.page<T>('products', page, sort, { includeInactive }, size);
  }

  all(includeInactive = false) {
    return collectPages((page) =>
      this.list({ page, size: 100, sort: 'id,asc', includeInactive }),
    ).pipe(
      map((products) =>
        products.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id - b.id),
      ),
    );
  }
}

export function productLabel(product: ProductOption | undefined, id: number): string {
  return product
    ? [product.name, product.partNumber].filter(Boolean).join(' · ')
    : 'Produto #' + id;
}
