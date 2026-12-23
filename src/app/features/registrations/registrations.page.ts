import { HttpErrorResponse } from '@angular/common/http';
import { KeyValuePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormsModule,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, forkJoin, map, of, switchMap } from 'rxjs';
import { apiError, collectPages, ErpApi, Page } from '../../core/api/erp-api.service';
import { requestState, RequestState } from '../../core/api/request-state';
import { AuthService } from '../../core/auth/auth.service';
import { roleLabel, roles } from '../../core/auth/permissions';
import { FocusHeading } from '../../shared/focus-heading.directive';
import { moneyAmount, nonBlank } from '../../shared/form-validation';
import { brl, cents, dateLabel, searchKey } from '../../shared/format';
import { MoneyInput } from '../../shared/money-input';
import { PageFooter } from '../../shared/page-footer';
import {
  canDeleteEmployee,
  canEditEmployee,
  canSaveEmployee,
  employeeRole,
  isEmployee,
} from './employee-permissions';
import { registrations } from './registration.config';
import {
  ClientCity,
  ClientSummary,
  DeletionReport,
  DeletionResult,
  dependencyLabels,
  FieldOption,
  FieldValue,
  RegistrationColumn,
  RegistrationField,
  RegistrationRow,
} from './registration.models';

const belowCostMessage =
  'O preco de venda esta abaixo do custo. Confirme a autorizacao para salvar.';

type FilterStatus = 'active' | 'inactive' | 'all';
type Panel = { mode: 'create' } | { mode: 'view' | 'edit' | 'deletion'; id: number; name: string };

@Component({
  selector: 'app-registrations-page',
  imports: [PageFooter, FormsModule, ReactiveFormsModule, KeyValuePipe, FocusHeading, MoneyInput],
  templateUrl: './registrations.page.html',
})
export class RegistrationsPage {
  private readonly api = inject(ErpApi);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute).snapshot;
  protected readonly config = registrations[this.route.routeConfig!.path!];
  private readonly isEmployees = this.config.endpoint === 'employees';
  protected readonly isProducts = this.config.endpoint === 'products';
  private readonly hideCost = computed(
    () => this.isProducts && this.auth.user()?.role !== roles.manager,
  );
  protected readonly columns = computed(() =>
    this.hideCost()
      ? this.config.columns.filter((column) => column.key !== 'costPrice')
      : this.config.columns,
  );
  protected readonly groups = computed(() =>
    this.hideCost()
      ? this.config.groups.map((group) => ({
          ...group,
          fields: group.fields.filter((field) => field.key !== 'costPrice'),
        }))
      : this.config.groups,
  );
  private readonly rejectedPrice = signal<number | null>(null);
  protected readonly isClients = this.config.endpoint === 'clients';
  protected readonly canCreate = computed(() =>
    (this.config.createRoles ?? this.config.writeRoles).includes(this.auth.user()?.role ?? ''),
  );
  protected readonly canWrite = computed(() =>
    this.config.writeRoles.includes(this.auth.user()?.role ?? ''),
  );
  protected readonly dependencyLabels = dependencyLabels;
  protected readonly dateLabel = dateLabel;
  protected readonly status = signal<FilterStatus>(
    this.isClients && this.route.queryParamMap.get('situacao') === 'inativos'
      ? 'inactive'
      : 'active',
  );
  protected readonly query = signal('');
  protected readonly state = signal('');
  protected readonly city = signal('');
  protected readonly page = signal(0);
  protected readonly sort = signal(
    this.isProducts ? 'name,asc' : this.config.endpoint === 'suppliers' ? 'name,id,asc' : 'id,asc',
  );
  protected readonly allowBelowCost = signal(false);
  protected readonly submitted = signal(false);
  protected readonly panel = signal<Panel | null>(null);
  protected readonly record = signal<RequestState<RegistrationRow> | null>(null);
  protected readonly report = signal<RequestState<DeletionReport> | null>(null);
  protected readonly form = signal<Record<string, FormControl<FieldValue>>>({});
  protected readonly relations = signal<RequestState<
    Record<'categories' | 'suppliers', RegistrationRow[]>
  > | null>(null);
  protected readonly saving = signal(false);
  protected readonly actionError = signal('');
  protected readonly success = signal('');
  private readonly revision = signal(0);

  private readonly listQuery = computed(() => ({
    includeInactive: this.status() !== 'active',
    page: this.page(),
    sort: this.sort(),
    revision: this.revision(),
  }));
  protected readonly list = toSignal(
    toObservable(this.listQuery).pipe(
      switchMap(({ includeInactive, page, sort }) =>
        requestState<RegistrationRow[] | Page<RegistrationRow>>(
          this.config.paginated
            ? this.api.page<RegistrationRow>(this.config.endpoint, page, sort, { includeInactive })
            : this.api.get<RegistrationRow[]>(this.config.endpoint, { includeInactive }),
          'Não foi possível carregar os cadastros.',
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } },
  );
  protected readonly pageInfo = computed(() => {
    const result = this.list();
    return result.kind === 'ready' && !Array.isArray(result.data) ? result.data : null;
  });
  protected readonly rows = computed(() => {
    const result = this.list();
    const status = this.status();
    const query = searchKey(this.query());
    const state = this.state();
    const city = this.city().toLocaleLowerCase('pt-BR');

    if (result.kind !== 'ready') return [];
    const content = Array.isArray(result.data) ? result.data : result.data.content;
    return content.filter(
      (row) =>
        (status === 'all' || row.status === (status === 'active')) &&
        (!state ||
          String(row['state'] ?? '')
            .trim()
            .toUpperCase() === state) &&
        (!city || this.cityKey(row) === city) &&
        (!query ||
          this.columns().some((column) => searchKey(this.cell(row, column)).includes(query))),
    );
  });

  protected readonly summary = toSignal(
    toObservable(this.revision).pipe(
      switchMap(() =>
        this.isClients
          ? requestState(
              this.api.get<ClientSummary>('clients/summary'),
              'Não foi possível carregar o resumo de clientes.',
            )
          : of(null),
      ),
    ),
  );
  private readonly cityQuery = computed(() => ({
    status: this.status(),
    states: this.state(),
    revision: this.revision(),
  }));
  protected readonly cities = toSignal(
    toObservable(this.cityQuery).pipe(
      switchMap(({ status, states }) =>
        this.isClients
          ? requestState(
              this.api.get<ClientCity[]>(
                'clients/filter-options/cities',
                states ? { status, states } : { status },
              ),
              'Não foi possível carregar as opções de cidade.',
            )
          : of(null),
      ),
    ),
  );
  protected readonly stateOptions = this.isClients
    ? this.config.groups.flatMap((group) => group.fields).find((field) => field.key === 'state')!
        .options!
    : [];

  protected refresh(): void {
    this.revision.update((value) => value + 1);
  }

  protected changeStatus(status: FilterStatus): void {
    this.status.set(status);
    this.city.set('');
    this.page.set(0);
  }

  protected changeSort(sort: string): void {
    this.sort.set(sort);
    this.page.set(0);
  }

  private cityKey(row: RegistrationRow): string {
    const state = String(row['state'] ?? '').trim();
    const city = String(row['city'] ?? '')
      .trim()
      .replace(/\s+/g, ' ');
    return (state + ':' + city).toLocaleLowerCase('pt-BR');
  }

  protected changeState(state: string): void {
    this.state.set(state);
    this.city.set('');
  }

  protected canEdit(row: RegistrationRow) {
    return this.canWrite() && (!this.isEmployees || canEditEmployee(this.auth.user(), row));
  }

  protected canRemove(id: number) {
    if (!this.isEmployees) return this.canWrite();
    const target = this.rows().find((row) => row.id === id);
    return !!target && canDeleteEmployee(this.auth.user(), target);
  }

  private profileLabel(row: RegistrationRow) {
    if (this.isEmployees && isEmployee(row)) {
      if (row.owner) return 'Gerente proprietário';
      const role = employeeRole(row.roleName);
      if (row.roleName && !role) return 'Perfil não suportado';
      return roleLabel(role ?? '-');
    }
    return roleLabel(String(row['roleName'] ?? '-'));
  }

  protected cell(row: RegistrationRow, column: RegistrationColumn): string {
    const value = row[column.key];
    if (value == null || value === '') return '—';
    if (column.format === 'role') return this.profileLabel(row);
    if (column.format === 'money' && typeof value === 'number') return brl(value);
    return String(value);
  }

  protected fieldLabel(row: RegistrationRow, field: RegistrationField): string {
    if (this.isEmployees && field.key === 'roleName') return this.profileLabel(row);
    const value = row[field.key];
    const option = field.options?.find((entry) => entry.value === value);
    return (
      option?.label ??
      (field.relationName ? row[field.relationName]?.toString() : undefined) ??
      this.cell(row, {
        key: field.key,
        label: field.label,
        format: field.key === 'roleName' ? 'role' : field.type === 'money' ? 'money' : undefined,
      })
    );
  }

  protected fieldOptions(field: RegistrationField): readonly FieldOption[] | undefined {
    if (this.isEmployees && field.key === 'roleName' && !this.auth.isOwner()) {
      return field.options?.filter((option) => option.value !== 'MANAGER');
    }
    if (!field.optionSource) return field.options;
    const relations = this.relations();
    return relations?.kind === 'ready'
      ? relations.data[field.optionSource].map(({ id, name }) => ({ value: id, label: name }))
      : [];
  }

  protected hasOption(options: readonly FieldOption[], value: FieldValue): boolean {
    return options.some((option) => option.value === value);
  }

  protected currentOptionLabel(field: RegistrationField): string {
    const result = this.record();
    if (field.relationName && result?.kind === 'ready') {
      const label = result.data[field.relationName];
      if (label) return String(label);
    }
    return String(this.form()[field.key].value);
  }

  protected loadRelations(panel: Panel): void {
    requestState(
      forkJoin({
        categories: this.api.get<RegistrationRow[]>('categories'),
        suppliers: collectPages((page) =>
          this.api.page<RegistrationRow>(
            'suppliers',
            page,
            'id,asc',
            { includeInactive: false },
            100,
          ),
        ).pipe(map((rows) => rows.filter((row) => row.status))),
      }),
      'Não foi possível carregar categorias e fornecedores.',
    )
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((result) => {
        if (this.panel() === panel) this.relations.set(result);
      });
  }

  protected open(panel: Panel): void {
    if (panel.mode === 'create' && !this.canCreate()) return;
    this.close();
    this.success.set('');
    this.panel.set(panel);
    if (this.isProducts && (panel.mode === 'create' || panel.mode === 'edit')) {
      this.loadRelations(panel);
    }
    if (panel.mode === 'create') {
      this.buildForm();
      return;
    }
    if (panel.mode === 'deletion') {
      requestState(
        this.api.get<DeletionReport>(this.path(panel.id) + '/deletion-report'),
        'Não foi possível consultar os vínculos.',
      )
        .pipe(takeUntilDestroyed(this.destroy))
        .subscribe((result) => {
          if (this.panel() === panel) this.report.set(result);
        });
      return;
    }
    requestState(
      this.api.get<RegistrationRow>(this.path(panel.id)),
      'Não foi possível carregar o cadastro.',
    )
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((result) => {
        if (this.panel() !== panel) return;
        if (panel.mode === 'edit' && result.kind === 'ready') {
          if (this.isEmployees && !this.canEdit(result.data)) {
            this.panel.set({ ...panel, mode: 'view' });
          } else {
            this.buildForm(result.data);
          }
        }
        this.record.set(result);
      });
  }

  protected close(): void {
    if (this.saving()) return;
    this.panel.set(null);
    this.record.set(null);
    this.report.set(null);
    this.relations.set(null);
    this.form.set({});
    this.resetConfirmation();
  }

  protected resetConfirmation(): void {
    this.rejectedPrice.set(null);
    this.allowBelowCost.set(false);
    this.submitted.set(false);
    this.actionError.set('');
  }

  protected isRequired(field: RegistrationField): boolean {
    return (
      field.required === true || (field.required === 'create' && this.panel()?.mode === 'create')
    );
  }

  protected fieldError(field: RegistrationField): string {
    const control = this.form()[field.key];
    const errors = control.errors;
    if ((!this.submitted() && !control.touched) || !errors) return '';
    if (errors['required']) return 'Preencha este campo.';
    if (errors['email']) return 'Informe um e-mail válido.';
    if (errors['minlength']) return `Use pelo menos ${field.min} caracteres.`;
    if (errors['maxlength']) return `Use até ${field.max} caracteres.`;
    if (errors['min'] || errors['moneyAmount'])
      return 'Informe um valor a partir de zero, com até duas casas decimais.';
    return field.patternMessage ?? 'Confira o formato informado.';
  }

  protected save(): void {
    const panel = this.panel();
    if (
      !panel ||
      (panel.mode === 'create' ? !this.canCreate() : !this.canWrite()) ||
      (panel.mode !== 'create' && panel.mode !== 'edit') ||
      this.saving()
    )
      return;
    this.submitted.set(true);
    this.actionError.set('');
    if (this.isProducts && this.relations()?.kind !== 'ready') return;

    const controls = this.form();
    if (Object.values(controls).some((control) => control.invalid)) {
      this.actionError.set('Revise os campos indicados antes de salvar.');
      return;
    }

    const body = Object.fromEntries(
      this.groups()
        .flatMap((group) => group.fields)
        .map((field) => [field.key, this.normalize(field, controls[field.key].value)]),
    );
    if (this.isEmployees) {
      const record = this.record();
      const target = record?.kind === 'ready' ? record.data : null;
      if (
        (panel.mode === 'edit' && target?.id !== panel.id) ||
        !canSaveEmployee(this.auth.user(), target, body['roleName'], body['status'])
      ) {
        this.actionError.set('Seu perfil não permite salvar essas alterações.');
        return;
      }
    }
    if (!body['password']) delete body['password'];
    if (this.config.endpoint === 'suppliers' && !body['address']) delete body['address'];
    if (this.isProducts && this.belowCost()) {
      if (!this.allowBelowCost()) {
        this.actionError.set('Confirme o preço de venda abaixo do custo para salvar.');
        return;
      }
      body['allowSaleBelowCost'] = true;
    }
    const request =
      panel.mode === 'create'
        ? this.api.post<RegistrationRow>(this.config.endpoint, body)
        : this.api.put<RegistrationRow>(this.path(panel.id), body);
    this.saving.set(true);
    request
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () =>
          this.complete(panel.mode === 'create' ? 'Cadastro criado.' : 'Cadastro atualizado.'),
        error: (error) => {
          const price = body['salePrice'];
          if (
            this.isProducts &&
            error instanceof HttpErrorResponse &&
            error.status === 400 &&
            error.error?.message === belowCostMessage &&
            typeof price === 'number' &&
            this.form()['salePrice']?.value === price
          ) {
            this.rejectedPrice.set(price);
            this.allowBelowCost.set(false);
            this.actionError.set('Confirme o preço de venda abaixo do custo para salvar.');
            return;
          }
          this.actionError.set(apiError(error, 'Não foi possível salvar o cadastro.'));
        },
      });
  }

  protected belowCost(): boolean {
    const { costPrice, salePrice } = this.form();
    if (this.rejectedPrice() !== null && this.rejectedPrice() === salePrice?.value) return true;
    return (
      typeof costPrice?.value === 'number' &&
      typeof salePrice?.value === 'number' &&
      cents(salePrice.value) < cents(costPrice.value)
    );
  }

  protected remove(): void {
    const panel = this.panel();
    if (
      panel?.mode !== 'deletion' ||
      !this.canRemove(panel.id) ||
      this.report()?.kind !== 'ready' ||
      this.saving()
    )
      return;
    this.actionError.set('');
    this.saving.set(true);
    this.api
      .delete<DeletionResult | null>(this.path(panel.id))
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (result) =>
          this.complete(
            result?.message ||
              (result?.mode === 'SOFT_DELETE' ? 'Cadastro desativado.' : 'Exclusão processada.'),
          ),
        error: (error) =>
          this.actionError.set(apiError(error, 'Não foi possível concluir a exclusão.')),
      });
  }

  private buildForm(record?: RegistrationRow): void {
    const fields = this.groups().flatMap((group) => group.fields);
    this.form.set(
      Object.fromEntries(
        fields.map((field) => {
          const validators: ValidatorFn[] = [];
          if (this.isRequired(field)) validators.push(Validators.required, nonBlank);
          if (field.type === 'email') validators.push(Validators.email);
          if (field.min) validators.push(Validators.minLength(field.min));
          if (field.max) validators.push(Validators.maxLength(field.max));
          if (field.type === 'money') validators.push(Validators.min(0), moneyAmount);
          if (field.pattern || field.digits) {
            validators.push((control) => {
              const raw = String(control.value ?? '').trim();
              const value = this.normalize(field, raw);
              if (!raw) return null;
              if (!value || (field.pattern && !field.pattern.test(String(value))))
                return { pattern: true };
              return null;
            });
          }
          let value =
            record?.[field.key] ?? field.defaultValue ?? (field.type === 'money' ? null : '');
          if (field.key === 'roleName' && typeof value === 'string') {
            value = employeeRole(value) ?? value;
          }
          const control = new FormControl<FieldValue>(value, validators);
          if (
            this.isEmployees &&
            record?.['owner'] === true &&
            (field.key === 'status' || field.key === 'roleName')
          )
            control.disable();
          return [field.key, control];
        }),
      ),
    );
  }

  private normalize(field: RegistrationField, value: FieldValue): FieldValue {
    if (typeof value !== 'string' || field.type === 'password') return value;
    return field.digits ? value.replace(/\D/g, '') : value.trim();
  }

  private complete(message: string): void {
    this.saving.set(false);
    this.close();
    this.success.set(message);
    this.page.set(0);
    this.refresh();
  }

  private path(id: number): string {
    return `${this.config.endpoint}/${id}`;
  }
}
