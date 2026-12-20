import { roles } from '../../core/auth/permissions';
import { canDeleteEmployee, canEditEmployee, canSaveEmployee } from './employee-permissions';

describe('Hierarquia de funcionários', () => {
  const manager = { employeeId: 2, role: roles.manager, owner: false, name: 'Ana' };
  const owner = { ...manager, employeeId: 1, owner: true };
  const employee = { id: 3, name: 'Carlos', roleName: 'Vendedor', status: true, owner: false };
  const principal = { ...employee, id: 1, roleName: 'MANAGER', owner: true };
  it('permite ao gerente comum administrar a equipe sem promover gerentes', () => {
    expect(canSaveEmployee(manager, null, 'STOCK', true)).toBe(true);
    expect(canSaveEmployee(manager, employee, 'BUYER', false)).toBe(true);
    expect(canDeleteEmployee(manager, employee)).toBe(true);
    expect(canSaveEmployee(manager, null, 'MANAGER', true)).toBe(false);
    expect(canSaveEmployee(manager, employee, 'MANAGER', true)).toBe(false);
  });
  for (const roleName of ['MANAGER', 'Gerente', 'ROLE_MANAGER']) {
    it('reserva a administração de ' + roleName + ' ao proprietário', () => {
      const target = { ...employee, roleName };
      expect(canEditEmployee(manager, target)).toBe(false);
      expect(canDeleteEmployee(manager, target)).toBe(false);
      expect(canSaveEmployee(manager, target, 'STOCK', true)).toBe(false);
      expect(canDeleteEmployee(owner, target)).toBe(true);
      expect(canSaveEmployee(owner, target, 'MANAGER', false)).toBe(true);
    });
  }
  it('preserva a titularidade e a situação ativa do proprietário', () => {
    expect(canSaveEmployee(owner, principal, 'MANAGER', true)).toBe(true);
    expect(canSaveEmployee(owner, principal, 'MANAGER', false)).toBe(false);
    expect(canSaveEmployee(owner, principal, 'STOCK', true)).toBe(false);
    expect(canDeleteEmployee(owner, principal)).toBe(false);
    expect(canEditEmployee({ ...owner, employeeId: 4 }, principal)).toBe(false);
    expect(canEditEmployee(manager, principal)).toBe(false);
  });
  it('exige gerente autenticado e dados de autorização válidos', () => {
    expect(canEditEmployee({ ...manager, role: roles.sales }, employee)).toBe(false);
    expect(canEditEmployee(owner, { ...employee, owner: undefined })).toBe(false);
    expect(canDeleteEmployee(manager, { ...employee, roleName: null })).toBe(false);
    expect(canSaveEmployee(null, null, 'BUYER', true)).toBe(false);
    expect(canSaveEmployee(manager, null, 'DESCONHECIDO', true)).toBe(false);
    expect(canEditEmployee(manager, { ...employee, roleName: 'DESCONHECIDO' })).toBe(false);
  });
});
