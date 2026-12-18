import { inject, Injectable } from '@angular/core';
import { EMPTY, expand, map, reduce } from 'rxjs';
import { ErpApi } from '../../core/api/erp-api.service';

export interface ProductOption {
  id: number;
  name: string;
  partNumber: string;
  salePrice: number;
  costPrice: number;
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
    const query = { page: 0, size: 100, sort: 'id,asc', includeInactive };
    return this.list(query).pipe(
      expand((result) =>
        result.number + 1 < result.totalPages
          ? this.list({ ...query, page: result.number + 1 })
          : EMPTY,
      ),
      map((result) => result.content),
      reduce((all, page) => all.concat(page), [] as ProductOption[]),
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
