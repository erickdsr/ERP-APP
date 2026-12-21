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
  it('mostra centavos e milhar sem alterar o valor numérico do formulário', () => {
    const fixture = TestBed.createComponent(MoneyInputHost);
    fixture.detectChanges();
    const field = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    expect(field.value).toBe('10,00');
    field.value = '1.222,90';
    field.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.amount.value).toBe(1222.9);
    field.dispatchEvent(new Event('blur'));
    expect(field.value).toBe('1.222,90');

    field.value = '12.50';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    expect(fixture.componentInstance.amount.value).toBe(12.5);
    expect(field.value).toBe('12,50');

    field.value = '12,345';
    field.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.amount.invalid).toBe(true);
  });
});
