import { catchError, map, Observable, of, startWith } from 'rxjs';
import { apiError } from './erp-api.service';

export type RequestState<T> =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; data: T };

export function requestState<T>(
  request: Observable<T>,
  fallback: string,
): Observable<RequestState<T>> {
  return request.pipe(
    map((data): RequestState<T> => ({ kind: 'ready', data })),
    catchError((error) =>
      of<RequestState<T>>({ kind: 'error', message: apiError(error, fallback) }),
    ),
    startWith<RequestState<T>>({ kind: 'loading' }),
  );
}
