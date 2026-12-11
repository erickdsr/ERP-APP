import { Component, computed, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin, map, switchMap } from 'rxjs';
import { apiError, ErpApi } from '../../core/api/erp-api.service';
import { requestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import { FocusHeading } from '../../shared/focus-heading.directive';
import { moneyAmount, wholeNumber } from '../../shared/form-validation';
import { brl, cents } from '../../shared/format';
import { ProductCatalog, ProductOption, productLabel } from '../products/product-catalog.service';
import { NamedRecord, Purchase, PurchaseRequest } from './order.models';

function itemForm() {
  return new FormGroup({
    productId: new FormControl<number | null>(null, Validators.required),
    quantity: new FormControl<number | null>(1, [
      Validators.required,
      Validators.min(1),
      wholeNumber,
    ]),
    unitCost: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      moneyAmount,
    ]),
  });
}

@Component({
  selector: 'app-order-form',
  imports: [ReactiveFormsModule, FocusHeading],
  templateUrl: './order-form.html',
})
export class OrderForm {
  private readonly api = inject(ErpApi);
  private readonly catalog = inject(ProductCatalog);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private readonly revision = signal(0);
  readonly saved = output<Purchase>();
  readonly closed = output<void>();
  protected readonly employee = this.auth.user;
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly actionError = signal('');
  protected readonly brl = brl;
  protected readonly productLabel = productLabel;

  protected readonly items = new FormArray([itemForm()]);
  protected readonly form = new FormGroup({
    partnerId: new FormControl<number | null>(null, Validators.required),
    notes: new FormControl('', { nonNullable: true, validators: Validators.maxLength(255) }),
    items: this.items,
  });
  private readonly values = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    {
      initialValue: this.form.getRawValue(),
    },
  );
  protected readonly rowTotals = computed(() =>
    this.values().items.map((line) => (line.quantity ?? 0) * cents(line.unitCost ?? 0)),
  );
  protected readonly total = computed(() =>
    this.rowTotals().reduce((sum, value) => sum + value, 0),
  );

  protected readonly lookups = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        requestState(
          forkJoin({
            partners: this.api.get<NamedRecord[]>('suppliers'),
            products: this.catalog.all(),
          }),
          'Não foi possível carregar fornecedores e produtos.',
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } },
  );

  protected retry(): void {
    this.revision.update((value) => value + 1);
  }

  protected selectProduct(index: number, products: ProductOption[]): void {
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

  protected close(): void {
    if (!this.saving()) this.closed.emit();
  }

  protected save(): void {
    if (this.saving() || this.lookups().kind !== 'ready') return;
    this.submitted.set(true);
    this.actionError.set('');
    const employeeId = this.employee()?.employeeId;
    const { partnerId, notes, items } = this.form.getRawValue();
    if (!employeeId || this.form.invalid || partnerId == null) {
      this.actionError.set(
        'Revise o fornecedor, os produtos, as quantidades e os valores informados.',
      );
      return;
    }
    if (!Number.isSafeInteger(this.total())) {
      this.actionError.set('O total da compra excede o limite para cálculo.');
      return;
    }
    const body: PurchaseRequest = {
      supplierId: partnerId,
      employeeId,
      notes: notes.trim(),
      items: items.map(({ productId, quantity, unitCost }) => ({
        productId: productId!,
        quantity: quantity!,
        unitCost: unitCost!,
      })),
    };
    this.saving.set(true);
    this.api
      .post<Purchase>('purchases', body)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (purchase) => this.saved.emit(purchase),
        error: (error) =>
          this.actionError.set(apiError(error, 'Não foi possível registrar a compra.')),
      });
  }
}
