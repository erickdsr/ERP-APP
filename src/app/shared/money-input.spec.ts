import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { moneyAmount } from './form-validation';
import { MoneyInput } from './money-input';

@Component({
  imports: [ReactiveFormsModule, MoneyInput],
  template: '<input appMoneyInput type="text" [formControl]="amount" />',
})
class MoneyInputHost {
  amount = new FormControl<number | null>(10, [Validators.required, moneyAmount]);
}

describe('Campo monetário', () => {
  it('preenche centavos da direita para a esquerda e preserva o valor numérico', () => {
    const fixture = TestBed.createComponent(MoneyInputHost);
    fixture.detectChanges();
    const field = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    expect(field.value).toBe('10,00');
    field.setSelectionRange(0, field.value.length);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true }));
    expect(field.value).toBe('00,05');
    fixture.componentInstance.amount.setValue(null);
    expect(field.value).toBe('00,00');
    expect(fixture.componentInstance.amount.value).toBeNull();

    for (const [key, display, value] of [
      ['1', '00,01', 0.01],
      ['2', '00,12', 0.12],
      ['3', '01,23', 1.23],
    ] as const) {
      field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      expect(field.value).toBe(display);
      expect(fixture.componentInstance.amount.value).toBe(value);
    }
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    expect(field.value).toBe('00,12');
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    expect(field.value).toBe('00,00');
    expect(fixture.componentInstance.amount.value).toBeNull();

    field.value = '1.222,90';
    field.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.amount.value).toBe(1222.9);
    expect(field.value).toBe('1.222,90');

    field.value = '12.50';
    field.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.amount.value).toBe(12.5);
    expect(field.value).toBe('12,50');

    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', {
      value: { getData: () => 'R$ 2.345,67' },
    });
    field.dispatchEvent(paste);
    expect(fixture.componentInstance.amount.value).toBe(2345.67);
    expect(field.value).toBe('2.345,67');
  });
});
