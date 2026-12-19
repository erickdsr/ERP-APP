import { AuthenticatedUser } from '../../core/auth/auth.models';
import { roleOptions, roles } from '../../core/auth/permissions';
import { EmployeeResponse, RegistrationRow } from './registration.models';

export function isEmployee(row: RegistrationRow): row is EmployeeResponse {
  return (
    typeof row['owner'] === 'boolean' &&
    (typeof row['roleName'] === 'string' || row['roleName'] === null)
  );
}

export function employeeRole(value: string | null) {
  const key = value
    ?.normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toUpperCase()
    .replace(/^ROLE[_\s-]*/, '')
    .replace(/[_\s-]+/g, ' ')
    .trim();
  if (key === 'SELLER' || key === 'SALES PERSON') return 'SALESPERSON';
  if (key === 'STOCKKEEPER' || key === 'ESTOQUE') return 'STOCK';
  return roleOptions.find((option) => option.value === key || option.label.toUpperCase() === key)
    ?.value;
}

export function canEditEmployee(actor: AuthenticatedUser | null, target: RegistrationRow) {
  if (actor?.role !== roles.manager || !isEmployee(target)) return false;
  const role = employeeRole(target.roleName);
  if (!role) return false;
  if (target.owner)
    return actor.owner && actor.employeeId === target.id && target.status && role === 'MANAGER';
  return role !== 'MANAGER' || actor.owner;
}

export function canDeleteEmployee(actor: AuthenticatedUser | null, target: RegistrationRow) {
  return canEditEmployee(actor, target) && target['owner'] === false;
}

export function canSaveEmployee(
  actor: AuthenticatedUser | null,
  target: RegistrationRow | null,
  role: unknown,
  status: unknown,
) {
  if (actor?.role !== roles.manager || (target && !canEditEmployee(actor, target))) return false;
  if (!roleOptions.some((option) => option.value === role) || typeof status !== 'boolean')
    return false;
  if (target?.['owner']) return role === 'MANAGER' && status;
  return role !== 'MANAGER' || actor.owner;
}
