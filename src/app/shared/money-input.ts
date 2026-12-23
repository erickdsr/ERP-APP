import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

const decimal = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

@Directive({
  selector: 'input[appMoneyInput]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyInput), multi: true },
  ],
  host: {
    '(input)': 'onInput()',
    '(keydown)': 'onKeydown($event)',
    '(paste)': 'onPaste($event)',
    '(click)': 'moveCursorToEnd()',
    '(blur)': 'onBlur()',
  },
})
export class MoneyInput implements ControlValueAccessor {
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private onChange: (value: number | null) => void = () => {};
  private onTouched: () => void = () => {};
  private valueInCents: number | null = null;
  private notifyingInput = false;

  writeValue(value: number | null): void {
    const cents = value == null ? null : Math.round(value * 100);
    this.valueInCents = cents != null && Number.isSafeInteger(cents) ? cents : null;
    this.render();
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
    if (this.notifyingInput) return;
    const digits = this.element.value.replace(/\D/g, '');
    this.setCents(digits ? Number(digits) : null);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^\d$/.test(event.key)) {
      event.preventDefault();
      const selected =
        this.element.selectionStart === 0 &&
        this.element.selectionEnd === this.element.value.length;
      this.setCents((selected ? 0 : (this.valueInCents ?? 0)) * 10 + Number(event.key));
      this.notifyInput();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      this.setCents(Math.floor((this.valueInCents ?? 0) / 10));
      this.notifyInput();
    } else if (event.key === 'Delete') {
      event.preventDefault();
      this.setCents(null);
      this.notifyInput();
    } else if (event.key === ',' || event.key === '.') {
      event.preventDefault();
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const digits = event.clipboardData?.getData('text').replace(/\D/g, '') ?? '';
    if (digits) {
      this.setCents(Number(digits));
      this.notifyInput();
    }
  }

  protected moveCursorToEnd(): void {
    const end = this.element.value.length;
    this.element.setSelectionRange(end, end);
  }

  protected onBlur(): void {
    this.onTouched();
  }

  private setCents(cents: number | null): void {
    if (cents != null && (!Number.isSafeInteger(cents) || cents < 0)) {
      this.render();
      this.moveCursorToEnd();
      return;
    }
    this.valueInCents = cents;
    this.onChange(cents == null ? null : cents / 100);
    this.render();
    this.moveCursorToEnd();
  }

  private render(): void {
    const amount = (this.valueInCents ?? 0) / 100;
    this.element.value = (amount < 10 ? '0' : '') + decimal.format(amount);
  }

  private notifyInput(): void {
    this.notifyingInput = true;
    try {
      this.element.dispatchEvent(new Event('input', { bubbles: true }));
    } finally {
      this.notifyingInput = false;
    }
  }
}
