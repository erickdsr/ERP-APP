import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const session = auth.currentSession();

  if (!session) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }

  const roles = route.data['roles'] as readonly string[] | undefined;

  return !roles?.length || roles.includes(session.user.role)
    ? true
    : router.createUrlTree(['/acesso-negado']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.currentSession() ? inject(Router).createUrlTree(['/']) : true;
};
