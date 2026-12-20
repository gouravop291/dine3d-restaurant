export type DishPreset =
  | 'burger'
  | 'pizza'
  | 'biryani'
  | 'fries'
  | 'paneer'
  | 'momos'
  | 'shake'
  | 'lavacake';

export type MenuCategory = 'Starters' | 'Mains' | 'Fast Food' | 'Drinks' | 'Desserts';

export type PaymentMethod = 'UPI' | 'CASH' | 'CARD';

export type OrderStatus = 'NEW' | 'IN_PROCESS' | 'COMPLETED' | 'ACKNOWLEDGED' | 'PAID';

export type TerminalRequestStatus =
  | 'SENDING'
  | 'WAITING_FOR_CARD'
  | 'AUTHORIZING'
  | 'APPROVED'
  | 'DECLINED'
  | 'CANCELLED';

export type SyncMode = 'LIVE' | 'DEMO';

export interface CustomizationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface MenuItem {
  id: string;
  name: string;
  shortDesc: string;
  description: string;
  category: MenuCategory;
  price: number;
  isVeg: boolean;
  spiceLevel: 0 | 1 | 2 | 3;
  prepMinutes: number;
  inStock: boolean;
  preset: DishPreset;
  /** Optional external .glb photogrammetry model URL for future real scans */
  modelUrl?: string;
  accentColor: string;
  badgeText?: string;
  calories?: string;
  layerNames: string[];
  customizations: CustomizationOption[];
  gradientFrom: string;
  gradientTo: string;
  emoji: string;
}

export interface CartItem {
  cartKey: string;
  dishId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: CustomizationOption[];
  note: string;
  isVeg: boolean;
  preset: DishPreset;
}

export interface OrderItemSnapshot {
  dishId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: CustomizationOption[];
  note: string;
  isVeg: boolean;
  lineTotal: number;
}

export interface Order {
  id: string;
  tableNumber: number;
  roundNumber: number;
  items: OrderItemSnapshot[];
  subtotal: number;
  status: OrderStatus;
  preferredPayment: PaymentMethod;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  acknowledgedAt?: number;
  snoozedUntil?: number;
  paidAt?: number;
  billId?: string;
}

export interface TableBill {
  id: string;
  invoiceNumber: string;
  tableNumber: number;
  orderIds: string[];
  items: OrderItemSnapshot[];
  subtotal: number;
  gstPercent: number;
  cgst: number;
  sgst: number;
  roundOff: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  status: 'OPEN' | 'PAID';
  createdAt: number;
  paidAt?: number;
  rrn?: string;
  authCode?: string;
  cashReceived?: number;
  changeReturned?: number;
}

export interface CardTerminalRequest {
  id: string;
  billId: string;
  invoiceNumber: string;
  tableNumber: number;
  amount: number;
  merchantName: string;
  status: TerminalRequestStatus;
  createdAt: number;
  updatedAt: number;
  rrn?: string;
  authCode?: string;
  cardLast4?: string;
  cardNetwork?: string;
  declineReason?: string;
}

export interface RestaurantSettings {
  name: string;
  tagline: string;
  address: string;
  gstin: string;
  gstPercent: number;
  merchantUpiId: string;
  defaultSnoozeSeconds: number;
  tableCount: number;
  soundEnabled: boolean;
  adminPinHash: string;
}

export interface AppState {
  settings: RestaurantSettings;
  menu: MenuItem[];
  orders: Order[];
  bills: TableBill[];
  terminalRequest: CardTerminalRequest | null;
}

export const DEFAULT_SETTINGS: RestaurantSettings = {
  name: 'Saffron & Ember Bistro',
  tagline: 'Wood-Fired Kitchen • Interactive 3D Table Menu',
  address: '14, Residency Courtyard, Indore, MP 452001',
  gstin: '23AABCS1429B1Z5',
  gstPercent: 5,
  merchantUpiId: 'saffronember@upi',
  defaultSnoozeSeconds: 120,
  tableCount: 12,
  soundEnabled: true,
  // SHA-256 hash of default PIN "1234" (fallback plain check handled in utils/format.ts)
  adminPinHash: '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4',
};
