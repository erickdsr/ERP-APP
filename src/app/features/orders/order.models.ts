export interface NamedRecord {
  id: number;
  name: string;
}

export interface PurchaseItem {
  productId: number;
  quantity: number;
  unitCost: number | null;
  subtotal: number | null;
}

export interface Purchase {
  id: number;
  supplierId: number | null;
  supplierName: string | null;
  employeeId: number | null;
  employeeName: string | null;
  total: number | null;
  status: 'PENDENTE' | 'RECEBIDA' | 'CANCELADA';
  active: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string | null;
  items: PurchaseItem[];
}

export interface PurchaseRequest {
  supplierId: number;
  notes: string;
  items: { productId: number; quantity: number; unitCost: number }[];
}

export interface PurchaseDeletion {
  success: boolean;
  action: 'DELETED' | 'DEACTIVATED' | 'BLOCKED';
  message: string;
}

export interface SaleItem {
  productId: number;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
}

export interface SalePayment {
  paymentMethodId: number;
  amount: number;
}

export interface Sale {
  id: number;
  clientId: number | null;
  clientName: string | null;
  employeeId: number | null;
  employeeName: string | null;
  total: number;
  discount: number;
  status: 'PENDENTE' | 'FINALIZADA' | 'CANCELADA';
  notes: string | null;
  createdAt: string;
  updatedAt: string | null;
  items: SaleItem[];
  payments: SalePayment[];
}

export interface SaleRequest {
  clientId: number;
  employeeId: number;
  discount: number;
  notes: string;
  items: Omit<SaleItem, 'unitPrice' | 'subtotal'>[];
  payments: SalePayment[];
}

export type Order = Purchase | Sale;

export const orderStatusLabels = {
  PENDENTE: 'Pendente',
  RECEBIDA: 'Recebida',
  FINALIZADA: 'Finalizada',
  CANCELADA: 'Cancelada',
};
