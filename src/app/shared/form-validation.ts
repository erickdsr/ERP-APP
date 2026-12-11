import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const nonBlank: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;

export const wholeNumber: ValidatorFn = (control: AbstractControl) =>
  control.value == null || Number.isSafeInteger(control.value) ? null : { wholeNumber: true };

export const moneyAmount: ValidatorFn = (control: AbstractControl) =>
  control.value == null || /^\d+(\.\d{1,2})?$/.test(String(control.value))
    ? null
    : { moneyAmount: true };
