import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EMPTY, expand, Observable, reduce } from 'rxjs';
import { API_BASE_PATH } from './api.config';

export interface Page<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export function collectPages<T>(load: (page: number) => Observable<Page<T>>) {
  return load(0).pipe(
    expand((result) => (result.number + 1 < result.totalPages ? load(result.number + 1) : EMPTY)),
    reduce((all, result) => all.concat(result.content), [] as T[]),
  );
}

type Query = Record<string, string | number | boolean>;

@Injectable({ providedIn: 'root' })
export class ErpApi {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params?: Query) {
    return this.http.get<T>(this.url(path), { params });
  }

  page<T>(path: string, page: number, sort = 'id,asc', filters: Query = {}, size = 20) {
    return this.get<Page<T>>(path, { ...filters, page, sort, size: Math.min(100, size) });
  }

  post<T>(path: string, body: unknown) {
    return this.http.post<T>(this.url(path), body);
  }

  put<T>(path: string, body: unknown) {
    return this.http.put<T>(this.url(path), body);
  }

  patch<T>(path: string, body: unknown = null) {
    return this.http.patch<T>(this.url(path), body);
  }

  delete<T>(path: string) {
    return this.http.delete<T>(this.url(path));
  }

  private url(path: string) {
    return `${API_BASE_PATH}/${path}`;
  }
}

export function apiError(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;

  if (error.status === 0 || error.status === 502 || error.status === 504) {
    return 'Não foi possível conectar à API. Tente novamente.';
  }

  if (error.status === 403) return 'Seu perfil não tem permissão para esta operação.';
  if (error.status === 401) return 'Sua sessão expirou. Entre novamente.';

  const message: unknown = error.error?.message;
  if (typeof message === 'string' && message.trim()) return message;

  switch (error.status) {
    case 400:
      return 'Confira os dados informados e tente novamente.';
    case 404:
      return 'O registro solicitado não foi encontrado.';
    case 409:
      return 'A operação conflita com um registro existente ou vinculado.';
    default:
      return fallback;
  }
}
