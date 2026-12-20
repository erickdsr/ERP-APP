import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, PRIMARY_OUTLET, Router } from '@angular/router';
import { LucideEye, LucideEyeOff } from '@lucide/angular';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, LucideEye, LucideEyeOff],
  templateUrl: './login.page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly form = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly pending = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly passwordVisible = signal(false);

  protected togglePasswordVisibility(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  protected submit(): void {
    if (this.pending()) {
      return;
    }

    this.errorMessage.set(null);
    const email = this.form.controls.email;
    email.setValue(email.value.trim());

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.pending.set(true);
    this.auth
      .login(this.form.getRawValue())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => void this.router.navigateByUrl(this.returnUrl(), { replaceUrl: true }),
        error: (error: unknown) => this.errorMessage.set(loginErrorMessage(error)),
      });
  }

  private returnUrl() {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');

    if (!url?.startsWith('/') || url.startsWith('//') || url.includes('\\')) {
      return this.router.createUrlTree(['/']);
    }

    const destination = this.router.parseUrl(url);
    const firstSegment = destination.root.children[PRIMARY_OUTLET]?.segments[0]?.path;

    return firstSegment === 'login' ? this.router.createUrlTree(['/']) : destination;
  }
}

function loginErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 400:
        return 'Confira o e-mail e a senha informados.';
      case 401:
      case 403:
        return 'E-mail ou senha inválidos.';
      case 0:
      case 502:
      case 503:
      case 504:
        return 'O servidor está indisponível. Tente novamente em instantes.';
    }
  }

  return 'Não foi possível entrar. Tente novamente.';
}
