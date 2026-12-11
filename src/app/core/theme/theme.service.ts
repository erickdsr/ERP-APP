import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const storageKey = 'erp.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly selected = signal<Theme>('light');
  readonly theme = this.selected.asReadonly();

  initialize(): void {
    let theme: Theme = 'light';
    try {
      if (this.document.defaultView?.localStorage.getItem(storageKey) === 'dark') {
        theme = 'dark';
      }
    } catch {
      // A preferência permanece disponível em memória quando o armazenamento é bloqueado.
    }
    this.apply(theme);
  }

  setTheme(theme: Theme): void {
    this.apply(theme);
    try {
      this.document.defaultView?.localStorage.setItem(storageKey, theme);
    } catch {
      // O tema já foi aplicado à página.
    }
  }

  private apply(theme: Theme): void {
    this.selected.set(theme);
    this.document.documentElement.dataset['theme'] = theme;
  }
}
