import { api } from './apiClient';

export type InventoryStatus =
  | 'available'
  | 'in_use'
  | 'maintenance'
  | 'IER (Quotation)'
  | 'Waiting For Confirmation'
  | 'Proceed With Repair'
  | 'Quality Check (QC)'
  | 'Return With Repair'
  | 'FER';

export interface InventoryItem {
  mongoId: string;
  id: string; // human-friendly code e.g. INV001
  name: string;
  category: string;
  quantity: number;
  status: InventoryStatus;
  lastChecked: string; // ISO date string
  linkedEquipmentId?: string; // canonical equipment link
  // Extended display fields
  createdAt?: string; // ISO date string for "Date entered"
  pic?: string; // Person In Charge
  manufacturer?: string;
  accessories?: string | string[];
  serialNumber?: string;
}

export interface CreateInventoryItemData {
  code: string;
  name: string;
  category: string;
  status?: InventoryStatus;
  lastChecked?: string;
  linkedEquipmentId?: string;
  // new fields
  serialNumber?: string;
  pic?: string;
  manufacturer?: string;
  accessories?: string[] | string;
}

export interface UpdateInventoryItemData {
  name?: string;
  category?: string;
  status?: InventoryStatus;
  lastChecked?: string;
  linkedEquipmentId?: string;
  // new fields
  serialNumber?: string;
  pic?: string;
  manufacturer?: string;
  accessories?: string[] | string;
}

function mapServerItem(item: any): InventoryItem {
  return {
    mongoId: item._id,
    id: item.code,
    name: item.name,
    category: item.category,
    quantity: item.quantity,
    status: item.status,
    lastChecked: item.lastChecked,
    linkedEquipmentId: item.linkedEquipmentId,
    // Optional fields if backend provides them (safe fallbacks)
    createdAt: item.createdAt,
    pic: item.pic,
    manufacturer: item.manufacturer,
    accessories: item.accessories,
    serialNumber: item.serialNumber
  };
}

export async function getInventory(): Promise<InventoryItem[]> {
  const { data } = await api.get<{ data: any[] }>('/inventory');
  return (data?.data || []).map(mapServerItem);
}

export async function getInventoryItemById(id: string): Promise<InventoryItem> {
  const { data } = await api.get<{ data: any }>(`/inventory/${id}`);
  return mapServerItem(data?.data);
}

export async function createInventoryItem(data: CreateInventoryItemData): Promise<InventoryItem> {
  const { data: payload } = await api.post<{ data: any }>('/inventory', data);
  return mapServerItem(payload?.data);
}

export async function updateInventoryItem(mongoId: string, data: UpdateInventoryItemData): Promise<InventoryItem> {
  const { data: payload } = await api.put<{ data: any }>(`/inventory/${mongoId}`, data);
  return mapServerItem(payload?.data);
}

export async function deleteInventoryItem(mongoId: string): Promise<void> {
  await api.delete(`/inventory/${mongoId}`);
}