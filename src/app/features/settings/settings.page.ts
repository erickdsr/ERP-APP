import { Component, inject } from '@angular/core';
import { ThemeService } from '../../core/theme/theme.service';
import { FocusHeading } from '../../shared/focus-heading.directive';

@Component({
  selector: 'app-settings-page',
  imports: [FocusHeading],
  template: `
    <header class="erp-page-heading">
      <h1 appFocusHeading>Configurações</h1>
    </header>

    <fieldset class="erp-panel erp-fieldset max-w-lg" aria-describedby="theme-help">
      <legend>Tema</legend>
      <div class="erp-theme-options">
        <label>
          <input
            type="radio"
            name="theme"
            value="light"
            [checked]="appearance.theme() === 'light'"
            (change)="appearance.setTheme('light')"
          />
          Claro
        </label>
        <label>
          <input
            type="radio"
            name="theme"
            value="dark"
            [checked]="appearance.theme() === 'dark'"
            (change)="appearance.setTheme('dark')"
          />
          Escuro
        </label>
      </div>
      <p id="theme-help" class="erp-muted mt-2 text-sm">A preferência é salva neste navegador.</p>
    </fieldset>
  `,
})
export class SettingsPage {
  protected readonly appearance = inject(ThemeService);
}
