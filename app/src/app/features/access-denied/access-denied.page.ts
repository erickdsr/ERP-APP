import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-access-denied-page',
  imports: [RouterLink],
  template: `
    <h1 class="text-3xl font-semibold tracking-tight">Acesso negado</h1>
    <p class="mt-2 text-slate-600">Seu perfil não tem acesso a esta página.</p>
    <a routerLink="/" class="mt-5 inline-block font-medium text-teal-800 underline">
      Voltar à área de trabalho
    </a>
  `,
})
export class AccessDeniedPage {}
