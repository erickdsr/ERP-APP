export interface NamedRecord {
  id: number;
  name: string;
}

export interface PurchaseItem {
  productId: number;
  quantity: number;
  unitCost: number;
  subtotal: number;
}

export interface Purchase {
  id: number;
  supplierId: number | null;
  supplierName: string | null;
  employeeId: number | null;
  employeeName: string | null;
  total: number;
  status: 'PENDENTE' | 'RECEBIDA' | 'CANCELADA';
  active: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string | null;
  items: PurchaseItem[];
}

export interface PurchaseRequest {
  supplierId: number;
  employeeId: number;
  notes: string;
  items: Omit<PurchaseItem, 'subtotal'>[];
}

export interface PurchaseDeletion {
  success: boolean;
  action: 'DELETED' | 'DEACTIVATED' | 'BLOCKED';
  message: string;
}

export const orderStatusLabels = {
  PENDENTE: 'Pendente',
  RECEBIDA: 'Recebida',
  FINALIZADA: 'Finalizada',
  CANCELADA: 'Cancelada',
};
