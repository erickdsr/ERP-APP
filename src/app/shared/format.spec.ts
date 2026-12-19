import { brl } from './format';

describe('Formatação de valores em reais', () => {
  it('identifica valores restritos ou ausentes', () => {
    expect(brl(null)).toBe('Indisponível');
    expect(brl(undefined)).toBe('Indisponível');
  });
  it('preserva zero e a formatação em reais de valores numéricos', () => {
    expect(brl(0)).toBe('R$\u00a00,00');
    expect(brl(1234.56)).toBe('R$\u00a01.234,56');
  });
});
