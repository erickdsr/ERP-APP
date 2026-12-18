export type FieldValue = string | number | boolean | null;

export interface RegistrationRow {
  id: number;
  name: string;
  status: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  [field: string]: FieldValue | undefined;
}

export interface EmployeeResponse extends RegistrationRow {
  roleName: string | null;
  owner: boolean;
}

export interface FieldOption {
  value: string | number | boolean;
  label: string;
}

export interface RegistrationField {
  key: string;
  label: string;
  type?: 'email' | 'tel' | 'password' | 'textarea' | 'money';
  options?: readonly FieldOption[];
  optionSource?: 'categories' | 'suppliers';
  relationName?: string;
  required?: boolean | 'create';
  max?: number;
  min?: number;
  pattern?: RegExp;
  patternMessage?: string;
  digits?: boolean;
  defaultValue?: FieldValue;
}

export interface RegistrationColumn {
  key: string;
  label: string;
  format?: 'money' | 'role';
}

export interface RegistrationConfig {
  endpoint: string;
  title: string;
  statusFilterLabel: string;
  newLabel: string;
  createRoles?: readonly string[];
  writeRoles: readonly string[];
  columns: readonly RegistrationColumn[];
  groups: readonly { label: string; fields: readonly RegistrationField[] }[];
  paginated?: boolean;
}

export interface DeletionReport {
  hasDependencies: boolean;
  physicalDeletionAllowed: boolean;
  dependencies: Record<string, number>;
}

export interface DeletionResult {
  mode: 'SOFT_DELETE' | 'PHYSICAL_DELETE';
  message?: string;
}

export interface ClientSummary {
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
}

export interface ClientCity {
  estado: string;
  cidade: string;
  quantidadeClientes: number;
}

export const dependencyLabels: Record<string, string> = {
  products: 'Produtos',
  stock: 'Cadastros de estoque',
  movements: 'Movimentações',
  purchases: 'Compras',
  purchaseItems: 'Itens de compra',
  sales: 'Vendas',
  saleItems: 'Itens de venda',
  salePayments: 'Pagamentos',
};
