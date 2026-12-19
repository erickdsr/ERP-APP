import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { finalize, of, switchMap } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { apiError, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import { stockWriteRoles } from '../../core/auth/permissions';
import { PageFooter } from '../../shared/page-footer';
import { FocusHeading } from '../../shared/focus-heading.directive';
import { wholeNumber } from '../../shared/form-validation';
import { dateLabel, searchKey } from '../../shared/format';
import { ProductCatalog, productLabel } from '../products/product-catalog.service';

interface StockRecord {
  id: number;
  productId: number;
  quantity: number;
  minQuantity: number;
  location: string | null;
  updatedAt: string | null;
}

interface StockMovement {
  id: number;
  product: number;
  employee: number;
  type: 'ENTRADA' | 'SAIDA' | 'AJUSTE';
  reason: string | null;
  quantity: number;
  previousBalance: number;
  currentBalance: number;
  createdAt: string;
}

type StockTab = 'all' | 'low' | 'movements';
type StockPanel = { mode: 'create' } | { mode: 'view' | 'edit'; id: number };

@Component({
  selector: 'app-stock-page',
  imports: [PageFooter, FormsModule, ReactiveFormsModule, FocusHeading],
  templateUrl: './stock.page.html',
})
export class StockPage {
  private readonly api = inject(ErpApi);
  private readonly catalog = inject(ProductCatalog);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  protected readonly page = signal(0);
  private readonly revision = signal(0);

  protected readonly canWrite = computed(() =>
    stockWriteRoles.some((role) => role === this.auth.user()?.role),
  );
  protected readonly tab = signal<StockTab>(
    inject(ActivatedRoute).snapshot.queryParamMap.get('visao') === 'baixo' ? 'low' : 'all',
  );
  protected readonly productFilter = signal<number | null>(null);
  protected readonly query = signal('');
  protected readonly panel = signal<StockPanel | null>(null);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly actionError = signal('');
  protected readonly success = signal('');
  protected readonly dateLabel = dateLabel;
  protected readonly form = new FormGroup({
    productId: new FormControl<number | null>(null, Validators.required),
    quantity: new FormControl<number | null>(0, [
      Validators.required,
      Validators.min(0),
      wholeNumber,
    ]),
    minQuantity: new FormControl<number | null>(5, [Validators.min(0), wholeNumber]),
    location: new FormControl('', { nonNullable: true, validators: Validators.maxLength(50) }),
  });

  protected readonly products = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        requestState(this.catalog.all(true), 'Não foi possível carregar o catálogo de produtos.'),
      ),
    ),
    { initialValue: { kind: 'loading' } },
  );
  private readonly productMap = computed(() => {
    const catalog = this.products();
    return new Map(
      catalog.kind === 'ready' ? catalog.data.map((product) => [product.id, product]) : [],
    );
  });
  protected readonly activeProducts = computed(() =>
    [...this.productMap().values()].filter((product) => product.status),
  );

  private readonly listQuery = computed(() => ({
    tab: this.tab(),
    page: this.page(),
    revision: this.revision(),
  }));
  protected readonly list = toSignal(
    toObservable(this.listQuery).pipe(
      switchMap(({ tab, page }) =>
        tab === 'movements'
          ? of(null)
          : requestState(
              this.api.page<StockRecord>(tab === 'low' ? 'stock/low' : 'stock', page),
              'Não foi possível carregar o estoque.',
            ),
      ),
    ),
  );
  protected readonly rows = computed(() => {
    const result = this.list();
    const query = searchKey(this.query());
    return result?.kind === 'ready'
      ? result.data.content.filter((row) =>
          searchKey([this.label(row.productId), row.location].join(' ')).includes(query),
        )
      : [];
  });
  private readonly movementQuery = computed(() => ({
    tab: this.tab(),
    page: this.page(),
    productId: this.productFilter(),
    revision: this.revision(),
  }));
  protected readonly movements = toSignal(
    toObservable(this.movementQuery).pipe(
      switchMap(({ tab, productId, page }) =>
        tab === 'movements'
          ? requestState(
              this.api.page<StockMovement>(
                productId ? 'stock/movements/' + productId : 'stock/movements',
                page,
                'createdAt,id,desc',
              ),
              'Não foi possível carregar as movimentações.',
            )
          : of(null),
      ),
    ),
  );
  protected readonly movementRows = computed(() => {
    const result = this.movements();
    return result?.kind === 'ready' ? result.data.content : [];
  });
  private readonly detailId = computed(() => {
    const panel = this.panel();
    return panel && panel.mode !== 'create' ? panel.id : null;
  });
  private readonly detailQuery = computed(() => ({
    id: this.detailId(),
    revision: this.revision(),
  }));
  protected readonly detail = toSignal(
    toObservable(this.detailQuery).pipe(
      switchMap(({ id }) => {
        if (id === null) return of(null);
        return requestState(
          this.api.get<StockRecord>('stock/' + id),
          'Não foi possível carregar o cadastro de estoque.',
        );
      }),
    ),
  );

  protected label(id: number): string {
    return productLabel(this.productMap().get(id), id);
  }

  protected hasProduct(id: number): boolean {
    return this.productMap().has(id);
  }

  protected isActiveProduct(id: number): boolean {
    return this.productMap().get(id)?.status === true;
  }

  protected showTab(tab: StockTab, product: number | null = null): void {
    this.close();
    this.page.set(0);
    this.tab.set(tab);
    this.productFilter.set(product);
    this.query.set('');
  }

  protected refresh(): void {
    this.revision.update((revision) => revision + 1);
  }

  protected open(panel: StockPanel): void {
    this.close();
    this.success.set('');
    this.panel.set(panel);
  }

  protected edit(record: StockRecord): void {
    if (!this.canWrite() || this.saving()) return;
    this.open({ mode: 'edit', id: record.id });
    this.form.reset({
      productId: { value: record.productId, disabled: true },
      quantity: { value: record.quantity, disabled: true },
      minQuantity: record.minQuantity,
      location: record.location ?? '',
    });
  }

  protected close(): void {
    if (this.saving()) return;
    this.panel.set(null);
    this.form.reset({
      productId: { value: null, disabled: false },
      quantity: { value: 0, disabled: false },
      minQuantity: 5,
      location: '',
    });
    this.submitted.set(false);
    this.actionError.set('');
  }

  protected save(record: StockRecord | null): void {
    const panel = this.panel();
    if (!this.canWrite() || !panel || panel.mode === 'view' || this.saving()) return;
    this.submitted.set(true);
    this.actionError.set('');
    if (panel.mode === 'edit' && record?.id !== panel.id) return;
    const values = this.form.getRawValue();
    const { productId, quantity } = record ?? values;
    const { minQuantity, location } = values;
    if (this.form.invalid || productId == null || quantity == null) {
      this.actionError.set('Selecione um produto e informe quantidades inteiras a partir de zero.');
      return;
    }
    const body = {
      productId,
      quantity,
      minQuantity: minQuantity ?? 5,
      location: location.trim() || null,
    };
    const request =
      panel.mode === 'create'
        ? this.api.post<StockRecord>('stock', body)
        : this.api.patch<StockRecord>('stock/' + panel.id, body);
    this.saving.set(true);
    request
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.close();
          this.page.set(0);
          this.tab.set('all');
          this.query.set('');
          this.success.set('Cadastro de estoque salvo.');
          this.refresh();
        },
        error: (error) =>
          this.actionError.set(apiError(error, 'Não foi possível salvar o estoque.')),
      });
  }
}
