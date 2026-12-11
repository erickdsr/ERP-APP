import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { authErrorInterceptor, authTokenInterceptor } from './core/auth/auth.interceptors';
import { ThemeService } from './core/theme/theme.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => inject(ThemeService).initialize()),
    provideHttpClient(withInterceptors([authTokenInterceptor, authErrorInterceptor])),
    provideRouter(routes),
  ],
};
