export const roles = {
  manager: 'ROLE_MANAGER',
  sales: 'ROLE_SALESPERSON',
  stock: 'ROLE_STOCK',
  buyer: 'ROLE_BUYER',
} as const;

export type SupportedRole = (typeof roles)[keyof typeof roles];

export function isSupportedRole(role: unknown): role is SupportedRole {
  return Object.values(roles).some((supported) => supported === role);
}

export const managementRoles = [roles.manager];
export const salesRoles = [...managementRoles, roles.sales];
export const stockWriteRoles = [...managementRoles, roles.stock];
export const supplyRoles = [...stockWriteRoles, roles.buyer];
export const productReadRoles = [...supplyRoles, roles.sales];

export const roleOptions = [
  { value: 'MANAGER', label: 'Gerente' },
  { value: 'SALESPERSON', label: 'Vendedor' },
  { value: 'STOCK', label: 'Estoquista' },
  { value: 'BUYER', label: 'Comprador' },
];

export function roleLabel(role: string): string {
  return roleOptions.find(({ value }) => value === role.replace(/^ROLE_/, ''))?.label ?? role;
}
