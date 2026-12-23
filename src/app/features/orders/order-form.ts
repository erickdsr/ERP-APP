import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  catchError,
  distinctUntilChanged,
  finalize,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { apiError, collectPages, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import { FocusHeading } from '../../shared/focus-heading.directive';
import { moneyAmount, wholeNumber } from '../../shared/form-validation';
import { brl, cents } from '../../shared/format';
import { MoneyInput } from '../../shared/money-input';
import { ProductCatalog, ProductOption, productLabel } from '../products/product-catalog.service';
import { NamedRecord, Order, PurchaseRequest, SaleRequest } from './order.models';

function itemForm() {
  return new FormGroup({
    productId: new FormControl<number | null>(null, Validators.required),
    quantity: new FormControl<number | null>(1, [
      Validators.required,
      Validators.min(1),
      wholeNumber,
    ]),
    unitCost: new FormControl<number | null>(null, [Validators.min(0.01), moneyAmount]),
    discount: new FormControl<number | null>(0, [Validators.min(0), moneyAmount]),
  });
}

function paymentForm() {
  return new FormGroup({
    paymentMethodId: new FormControl<number | null>(null, Validators.required),
    amount: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      moneyAmount,
    ]),
  });
}

interface StockBalance {
  productId: number;
  quantity: number;
}

@Component({
  selector: 'app-order-form',
  imports: [ReactiveFormsModule, FocusHeading, MoneyInput],
  templateUrl: './order-form.html',
})
export class OrderForm {
  private readonly api = inject(ErpApi);
  private readonly catalog = inject(ProductCatalog);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private readonly revision = signal(0);
  readonly sale = input(false);
  readonly saved = output<Order>();
  readonly closed = output<void>();
  protected readonly employee = this.auth.user;
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly actionError = signal('');
  protected readonly brl = brl;
  protected readonly productLabel = productLabel;

  protected readonly items = new FormArray([itemForm()]);
  protected readonly payments = new FormArray<ReturnType<typeof paymentForm>>([]);
  protected readonly form = new FormGroup({
    partnerId: new FormControl<number | null>(null, Validators.required),
    notes: new FormControl('', { nonNullable: true, validators: Validators.maxLength(255) }),
    discount: new FormControl<number | null>(0, [Validators.min(0), moneyAmount]),
    items: this.items,
    payments: this.payments,
  });
  private readonly values = toSignal(
    this.form.valueChanges.pipe(
      tap(() => this.actionError.set('')),
      map(() => this.form.getRawValue()),
    ),
    {
      initialValue: this.form.getRawValue(),
    },
  );
  private readonly lookupQuery = computed(() => ({ sale: this.sale(), revision: this.revision() }));
  protected readonly lookups = toSignal(
    toObservable(this.lookupQuery).pipe(
      switchMap(({ sale }) =>
        requestState(
          forkJoin({
            partners: collectPages((page) =>
              this.api.page<NamedRecord & { status: boolean }>(
                sale ? 'clients' : 'suppliers',
                page,
                sale ? 'id,asc' : 'name,id,asc',
                { includeInactive: false },
                100,
              ),
            ).pipe(map((rows) => rows.filter((row) => row.status))),
            products: this.catalog.all(),
            methods: sale ? this.api.get<NamedRecord[]>('payment-methods') : of<NamedRecord[]>([]),
          }),
          sale
            ? 'Não foi possível carregar clientes, produtos e formas de pagamento.'
            : 'Não foi possível carregar fornecedores e produtos.',
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } },
  );
  private readonly productMap = computed(() => {
    const result = this.lookups();
    return new Map(
      result.kind === 'ready' ? result.data.products.map((product) => [product.id, product]) : [],
    );
  });
  private readonly stockRevision = signal(0);
  private readonly stockQuery = computed(() => ({
    ids: this.sale()
      ? [
          ...new Set(
            this.values()
              .items.map((item) => item.productId)
              .filter((id): id is number => id != null),
          ),
        ]
      : [],
    revision: this.stockRevision(),
  }));
  protected readonly stockBalances = toSignal(
    toObservable(this.stockQuery).pipe(
      distinctUntilChanged(
        (previous, current) =>
          previous.revision === current.revision &&
          previous.ids.join(',') === current.ids.join(','),
      ),
      switchMap(({ ids }) =>
        ids.length
          ? requestState(
              forkJoin(
                ids.map((id) => this.api.get<StockBalance>(`stock/availability/${id}`)),
              ).pipe(
                map(
                  (balances) =>
                    new Map(balances.map((balance) => [balance.productId, balance.quantity])),
                ),
                catchError((error: unknown) =>
                  error instanceof HttpErrorResponse &&
                  (error.status === 403 || error.status === 404)
                    ? of(null)
                    : throwError(() => error),
                ),
              ),
              'Não foi possível consultar o estoque.',
            )
          : of({ kind: 'ready' as const, data: new Map<number, number>() }),
      ),
    ),
    { initialValue: { kind: 'ready', data: new Map<number, number>() } },
  );
  protected readonly missingCost = computed(
    () => !this.sale() && this.values().items.some((item) => item.unitCost == null),
  );
  protected readonly rowTotals = computed(() =>
    this.values().items.map((line) => {
      const price = this.sale() ? this.salePrice(line.productId) : line.unitCost;
      const discount = this.sale() ? cents(line.discount ?? 0) : 0;
      return (line.quantity ?? 0) * cents(price ?? 0) - discount;
    }),
  );
  protected readonly total = computed(
    () =>
      this.rowTotals().reduce((sum, value) => sum + value, 0) -
      (this.sale() ? cents(this.values().discount ?? 0) : 0),
  );
  protected readonly paid = computed(() =>
    this.values().payments.reduce((sum, payment) => sum + cents(payment.amount ?? 0), 0),
  );

  ngOnInit(): void {
    if (this.sale()) this.payments.push(paymentForm());
  }

  protected salePrice(id: number | null): number | undefined {
    return id == null ? undefined : this.productMap().get(id)?.salePrice;
  }

  protected availableStock(id: number | null): number {
    const state = this.stockBalances();
    return id == null || state.kind !== 'ready' || state.data === null
      ? 0
      : (state.data.get(id) ?? 0);
  }

  protected stockKnown(id: number | null): boolean {
    const state = this.stockBalances();
    return id != null && state.kind === 'ready' && state.data !== null && state.data.has(id);
  }

  protected retryStock(): void {
    this.stockRevision.update((value) => value + 1);
  }

  protected requestedQuantity(id: number | null): number {
    return id == null
      ? 0
      : this.values().items.reduce(
          (total, item) => total + (item.productId === id ? (item.quantity ?? 0) : 0),
          0,
        );
  }

  protected stockExceeded(id: number | null): boolean {
    return (
      id != null && this.stockKnown(id) && this.requestedQuantity(id) > this.availableStock(id)
    );
  }

  protected retry(): void {
    this.revision.update((value) => value + 1);
  }

  protected selectProduct(index: number, products: ProductOption[]): void {
    if (this.sale()) return;
    const controls = this.items.at(index).controls;
    const product = products.find((item) => item.id === controls.productId.value);
    controls.unitCost.setValue(product?.costPrice ?? null);
  }

  protected addItem(): void {
    if (!this.saving()) this.items.push(itemForm());
  }

  protected removeItem(index: number): void {
    if (!this.saving() && this.items.length > 1) this.items.removeAt(index);
  }

  protected addPayment(): void {
    if (!this.saving()) this.payments.push(paymentForm());
  }

  protected removePayment(index: number): void {
    if (!this.saving() && this.payments.length > 1) this.payments.removeAt(index);
  }

  protected applyRemaining(index: number): void {
    const amount = this.payments.at(index).controls.amount;
    const difference = this.total() - this.paid();
    if (difference > 0) amount.setValue((cents(amount.value ?? 0) + difference) / 100);
  }

  protected close(): void {
    if (!this.saving()) this.closed.emit();
  }

  protected save(): void {
    if (this.saving() || this.lookups().kind !== 'ready') return;
    this.submitted.set(true);
    this.actionError.set('');
    const { partnerId, notes, items, payments, discount } = this.form.getRawValue();
    const sale = this.sale();
    if (
      this.form.invalid ||
      partnerId == null ||
      (!sale && items.some((item) => item.unitCost == null))
    ) {
      this.actionError.set(
        sale
          ? 'Revise o cliente, os itens, os descontos e os pagamentos.'
          : 'Revise o fornecedor, os itens, as quantidades e os custos unitários.',
      );
      return;
    }
    const stock = this.stockBalances();
    if (
      sale &&
      (stock.kind !== 'ready' ||
        (stock.data !== null && items.some((item) => !this.stockKnown(item.productId))))
    ) {
      this.actionError.set('Consulte o estoque dos produtos antes de registrar a venda.');
      return;
    }
    if (sale && items.some((item) => this.stockExceeded(item.productId))) {
      this.actionError.set('A quantidade solicitada excede o estoque disponível. Revise os itens.');
      return;
    }
    if (![...this.rowTotals(), this.total(), this.paid()].every(Number.isSafeInteger)) {
      this.actionError.set('Os valores informados excedem o limite para cálculo.');
      return;
    }
    if (sale && (this.rowTotals().some((total) => total < 0) || this.total() < 0)) {
      this.actionError.set('Os descontos devem caber no subtotal do item e no total da venda.');
      return;
    }
    if (sale && this.paid() < this.total()) {
      this.actionError.set('O valor dos pagamentos deve cobrir o total da venda.');
      return;
    }
    const body: SaleRequest | PurchaseRequest = sale
      ? {
          clientId: partnerId,
          notes: notes.trim(),
          discount: discount ?? 0,
          items: items.map(({ productId, quantity, discount }) => ({
            productId: productId!,
            quantity: quantity!,
            discount: discount ?? 0,
          })),
          payments: payments.map(({ paymentMethodId, amount }) => ({
            paymentMethodId: paymentMethodId!,
            amount: amount!,
          })),
        }
      : {
          supplierId: partnerId,
          notes: notes.trim(),
          items: items.map(({ productId, quantity, unitCost }) => ({
            productId: productId!,
            quantity: quantity!,
            unitCost: unitCost!,
          })),
        };
    this.saving.set(true);
    this.api
      .post<Order>(sale ? 'sales' : 'purchases', body)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (order) => this.saved.emit(order),
        error: (error) =>
          this.actionError.set(
            apiError(
              error,
              sale ? 'Não foi possível registrar a venda.' : 'Não foi possível registrar a compra.',
            ),
          ),
      });
  }
}
