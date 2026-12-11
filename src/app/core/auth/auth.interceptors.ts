import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { isProtectedApiRequest } from '../api/api.config';
import { AuthService } from './auth.service';

export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isProtectedApiRequest(request) || request.headers.has('Authorization')) {
    return next(request);
  }

  const session = inject(AuthService).currentSession();

  return next(
    session
      ? request.clone({ setHeaders: { Authorization: `Bearer ${session.accessToken}` } })
      : request,
  );
};

export const authErrorInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isProtectedApiRequest(request)) {
    return next(request);
  }

  const auth = inject(AuthService);
  const session = auth.currentSession();

  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) {
    return next(request);
  }

  return next(request).pipe(
    tap({
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          auth.invalidate(session);
        }
      },
    }),
  );
};
