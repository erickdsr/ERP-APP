export const roles = {
  admin: 'ROLE_ADMIN',
  manager: 'ROLE_MANAGER',
  sales: 'ROLE_SALESPERSON',
  stock: 'ROLE_STOCK',
  buyer: 'ROLE_BUYER',
} as const;

export const managementRoles = [roles.admin, roles.manager];
export const salesRoles = [...managementRoles, roles.sales];
export const stockWriteRoles = [...managementRoles, roles.stock];
export const supplyRoles = [...stockWriteRoles, roles.buyer];
export const productReadRoles = [...supplyRoles, roles.sales];

export const roleOptions = [
  { value: 'ADMIN', label: 'Administrador' },
  { value: 'MANAGER', label: 'Gerente' },
  { value: 'SALESPERSON', label: 'Vendedor' },
  { value: 'STOCK', label: 'Estoquista' },
  { value: 'BUYER', label: 'Comprador' },
];

export function roleLabel(role: string): string {
  return roleOptions.find(({ value }) => value === role.replace(/^ROLE_/, ''))?.label ?? role;
}
