import { Component, input, output } from '@angular/core';
import { Page } from '../core/api/erp-api.service';

@Component({
  selector: 'app-page-footer',
  template: `
    @let info = this.info();
    @if (info.number < info.totalPages) {
      <div class="erp-table-footer flex flex-wrap items-center justify-between gap-2">
        <p role="status">
          Página {{ info.number + 1 }} de {{ info.totalPages }} · {{ shown() }} exibidos nesta
          página · {{ info.totalElements }} registros na consulta ({{ info.size }} por página)
        </p>
        <div class="erp-actions" aria-label="Paginação">
          <button
            class="erp-button"
            type="button"
            [disabled]="info.number === 0"
            (click)="navigate.emit(info.number - 1)"
          >
            Anterior
          </button>
          <button
            class="erp-button"
            type="button"
            [disabled]="info.number + 1 >= info.totalPages"
            (click)="navigate.emit(info.number + 1)"
          >
            Próxima
          </button>
        </div>
      </div>
    } @else if (info.number > 0) {
      <button class="erp-button m-3" type="button" (click)="navigate.emit(0)">
        Voltar à primeira página
      </button>
    }
  `,
})
export class PageFooter {
  readonly info = input.required<Page<unknown>>();
  readonly shown = input.required<number>();
  readonly navigate = output<number>();
}
