import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

const decimal = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function parseMoney(text: string): number | null {
  const value = text.trim();
  if (!value) return null;

  const withComma = /^\d+(?:,\d{0,2})?$|^\d{1,3}(?:\.\d{3})+(?:,\d{0,2})?$/;
  const withDot = /^\d+(?:\.\d{1,2})?$/;
  let normalized: string;

  if (withComma.test(value)) normalized = value.replaceAll('.', '').replace(',', '.');
  else if (withDot.test(value)) normalized = value;
  else return NaN;

  const amount = Number(normalized);
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : NaN;
}

@Directive({
  selector: 'input[appMoneyInput]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyInput), multi: true },
  ],
  host: {
    '(input)': 'onInput()',
    '(blur)': 'onBlur()',
  },
})
export class MoneyInput implements ControlValueAccessor {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private onChange: (value: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    this.element.value = value == null || !Number.isFinite(value) ? '' : decimal.format(value);
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.element.disabled = disabled;
  }

  protected onInput(): void {
    this.onChange(parseMoney(this.element.value));
  }

  protected onBlur(): void {
    const value = parseMoney(this.element.value);
    if (value === null) this.element.value = '';
    else if (Number.isFinite(value)) this.element.value = decimal.format(value);
    this.onTouched();
  }
}
