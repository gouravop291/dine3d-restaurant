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

export type DietaryTag = 'JAIN' | 'VEGAN' | 'GF';

export type Allergen = 'Dairy' | 'Nuts' | 'Gluten' | 'Soy';

export type KitchenStation = 'GRILL' | 'TANDOOR' | 'BAR' | 'DESSERT';

export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'ZOMATO' | 'SWIGGY';

export interface PartialPaymentEntry {
  method: PaymentMethod;
  amount: number;
  at: number;
}

export interface CompLogEntry {
  id: string;
  billId: string;
  tableNumber: number;
  itemName: string;
  amount: number;
  reason: string;
  createdAt: number;
}

export interface ExpenseEntry {
  id: string;
  title: string;
  amount: number;
  category: 'SUPPLIES' | 'GAS' | 'FUEL' | 'OTHER';
  createdAt: number;
}

export interface ShiftHandover {
  id: string;
  cashierName: string;
  expectedCash: number;
  actualCash: number;
  diff: number;
  createdAt: number;
}

export interface JukeboxTrack {
  id: string;
  title: string;
  votes: number;
  status: 'VOTING' | 'PLAYING' | 'DONE';
}

export interface PhotoReview {
  id: string;
  tableNumber: number;
  dishName: string;
  caption: string;
  imageDataUrl: string;
  createdAt: number;
}

export interface GiftCard {
  id: string;
  code: string;
  value: number;
  active: boolean;
}

export type SpicePreference = 'Mild' | 'Medium' | 'Spicy' | 'Extra Spicy';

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

export type Language = 'en' | 'hi' | 'hinglish';

export type BrandAccent = 'amber' | 'emerald' | 'rose' | 'sky' | 'violet';

export type TableRequestType = 'WATER' | 'CUTLERY' | 'CLEAN_TABLE' | 'BILL';

export interface TableRequest {
  id: string;
  tableNumber: number;
  type: TableRequestType;
  status: 'OPEN' | 'RESOLVED';
  createdAt: number;
  resolvedAt?: number;
}

export interface Branch {
  id: string;
  name: string;
  city: string;
  address: string;
}

export interface CustomizationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface RecipeUsage {
  ingredientId: string;
  qty: number;
}

export interface IngredientItem {
  id: string;
  name: string;
  unit: string;
  stock: number;
  lowThreshold: number;
}

export interface ComboOffer {
  id: string;
  title: string;
  dishIds: string[];
  discountAmount: number;
  emoji: string;
}

export interface MenuItem {
  id: string;
  name: string;
  shortDesc: string;
  description: string;
  category: MenuCategory;
  price: number;
  isVeg: boolean;
  dietaryTags?: DietaryTag[];
  allergens?: Allergen[];
  station?: KitchenStation;
  recipe?: RecipeUsage[];
  spiceLevel: 0 | 1 | 2 | 3;
  prepMinutes: number;
  inStock: boolean;
  preset: DishPreset;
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
  spicePreference?: SpicePreference;
  isVeg: boolean;
  preset: DishPreset;
  addedBy?: string;
}

export interface OrderItemSnapshot {
  dishId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: CustomizationOption[];
  note: string;
  spicePreference?: SpicePreference;
  station?: KitchenStation;
  isVeg: boolean;
  lineTotal: number;
  addedBy?: string;
}

export interface Order {
  id: string;
  tableNumber: number;
  orderType?: OrderType;
  pickupToken?: string;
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
  orderType?: OrderType;
  pickupToken?: string;
  orderIds: string[];
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  loyaltyPhone?: string;
  loyaltyPointsRedeemed?: number;
  gstPercent: number;
  cgst: number;
  sgst: number;
  roundOff: number;
  tipAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  status: 'OPEN' | 'PAID';
  /** Bill is only pushed to Cashier Ready-to-Pay queue once customer requests it */
  billRequested: boolean;
  billRequestedAt?: number;
  createdAt: number;
  paidAt?: number;
  rrn?: string;
  authCode?: string;
  cashReceived?: number;
  changeReturned?: number;
  partialPayments?: PartialPaymentEntry[];
  compAmount?: number;
}

export interface DishReview {
  id: string;
  dishId: string;
  dishName: string;
  tableNumber: number;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface LoyaltyAccount {
  phone: string;
  points: number;
  visits: number;
  lastVisitAt: number;
  birthday?: string;
}

export interface WaitlistEntry {
  id: string;
  name: string;
  phone: string;
  partySize: number;
  status: 'WAITING' | 'NOTIFIED' | 'SEATED';
  createdAt: number;
}

export interface Reservation {
  id: string;
  name: string;
  phone: string;
  partySize: number;
  slotLabel: string;
  preOrderNote: string;
  tableNumber?: number;
  status: 'PENDING' | 'CONFIRMED' | 'SEATED' | 'CANCELLED';
  createdAt: number;
}

export interface CouponCode {
  id: string;
  code: string;
  type: 'PERCENT' | 'FLAT';
  value: number;
  minSubtotal: number;
  active: boolean;
}

export interface StaffShift {
  id: string;
  staffName: string;
  role: 'KITCHEN' | 'CASHIER' | 'OWNER';
  clockInAt: number;
  clockOutAt?: number;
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
  googleReviewUrl: string;
  defaultSnoozeSeconds: number;
  tableCount: number;
  soundEnabled: boolean;
  requireStaffPin: boolean;
  happyHourEnabled: boolean;
  happyHourDiscountPercent: number;
  announcementBanner?: string;
  wifiName?: string;
  wifiPassword?: string;
  brandAccent: BrandAccent;
  activeBranchId: string;
  branches: Branch[];
  adminPinHash: string;
  cashierPinHash: string;
  kitchenPinHash: string;
}

export interface AppState {
  settings: RestaurantSettings;
  menu: MenuItem[];
  orders: Order[];
  bills: TableBill[];
  tableRequests: TableRequest[];
  /** Shared live group cart keyed by tableNumber string */
  groupCarts: Record<string, CartItem[]>;
  reviews: DishReview[];
  loyaltyAccounts: LoyaltyAccount[];
  waitlist: WaitlistEntry[];
  reservations: Reservation[];
  ingredients: IngredientItem[];
  coupons: CouponCode[];
  staffShifts: StaffShift[];
  pickupCounter: number;
  compLogs: CompLogEntry[];
  expenses: ExpenseEntry[];
  shiftHandovers: ShiftHandover[];
  jukebox: JukeboxTrack[];
  photoReviews: PhotoReview[];
  giftCards: GiftCard[];
  terminalRequest: CardTerminalRequest | null;
}

export const BRAND_ACCENT_HEX: Record<BrandAccent, string> = {
  amber: '#F59E0B',
  emerald: '#10B981',
  rose: '#F43F5E',
  sky: '#38BDF8',
  violet: '#A855F7',
};

export const DEFAULT_BRANCHES: Branch[] = [
  {
    id: 'branch-indore-1',
    name: 'Saffron & Ember — Vijay Nagar',
    city: 'Indore',
    address: '14, Residency Courtyard, Indore, MP 452001',
  },
  {
    id: 'branch-indore-2',
    name: 'Saffron & Ember — Palasia',
    city: 'Indore',
    address: '88, New Palasia High Street, Indore, MP 452001',
  },
];

export const DEFAULT_INGREDIENTS: IngredientItem[] = [
  { id: 'ing-paneer', name: 'Malai Paneer', unit: 'kg', stock: 8, lowThreshold: 2 },
  { id: 'ing-cheese', name: 'Cheddar & Mozzarella', unit: 'kg', stock: 6, lowThreshold: 1.5 },
  { id: 'ing-buns', name: 'Brioche Buns', unit: 'pcs', stock: 40, lowThreshold: 10 },
  { id: 'ing-potato', name: 'Idaho Potatoes', unit: 'kg', stock: 18, lowThreshold: 4 },
  { id: 'ing-rice', name: 'Saffron Basmati Rice', unit: 'kg', stock: 14, lowThreshold: 3 },
  { id: 'ing-flour', name: 'Sourdough / Momo Flour', unit: 'kg', stock: 12, lowThreshold: 3 },
  { id: 'ing-choco', name: 'Belgian Dark Chocolate', unit: 'kg', stock: 4.5, lowThreshold: 1 },
  { id: 'ing-milk', name: 'Cold Brew & Cream', unit: 'L', stock: 10, lowThreshold: 2.5 },
];

export const DEFAULT_COMBOS: ComboOffer[] = [
  {
    id: 'combo-burger',
    title: 'Burger + Fries + Shake Combo',
    dishIds: ['dish-burger', 'dish-fries', 'dish-shake'],
    discountAmount: 79,
    emoji: '🍔',
  },
  {
    id: 'combo-pizza',
    title: 'Pizza Night Duo (Pizza + Lava Cake)',
    dishIds: ['dish-pizza', 'dish-lavacake'],
    discountAmount: 60,
    emoji: '🍕',
  },
  {
    id: 'combo-royal',
    title: 'Royal Tandoor Feast (Paneer + Biryani)',
    dishIds: ['dish-paneer', 'dish-biryani'],
    discountAmount: 70,
    emoji: '🍲',
  },
];

export const DEFAULT_JUKEBOX: JukeboxTrack[] = [
  { id: 'trk-1', title: 'Lo-Fi Bollywood Evening Mix', votes: 4, status: 'PLAYING' },
  { id: 'trk-2', title: 'Indie Acoustic Chill', votes: 2, status: 'VOTING' },
  { id: 'trk-3', title: 'Upbeat Retro Café Classics', votes: 1, status: 'VOTING' },
];

export const DEFAULT_GIFT_CARDS: GiftCard[] = [
  { id: 'gc-500', code: 'GIFT500', value: 500, active: true },
  { id: 'gc-250', code: 'GIFT250', value: 250, active: true },
];

export const DEFAULT_COUPONS: CouponCode[] = [
  {
    id: 'cpn-game5',
    code: 'GAME5',
    type: 'PERCENT',
    value: 5,
    minSubtotal: 0,
    active: true,
  },
  {
    id: 'cpn-welcome',
    code: 'WELCOME10',
    type: 'PERCENT',
    value: 10,
    minSubtotal: 0,
    active: true,
  },
  {
    id: 'cpn-flat50',
    code: 'FLAT50',
    type: 'FLAT',
    value: 50,
    minSubtotal: 300,
    active: true,
  },
];

export const DEFAULT_SETTINGS: RestaurantSettings = {
  name: 'Saffron & Ember Bistro',
  tagline: 'Wood-Fired Kitchen • Interactive 3D Table Menu',
  address: '14, Residency Courtyard, Indore, MP 452001',
  gstin: '23AABCS1429B1Z5',
  gstPercent: 5,
  merchantUpiId: 'saffronember@upi',
  googleReviewUrl: 'https://maps.google.com',
  defaultSnoozeSeconds: 120,
  tableCount: 12,
  soundEnabled: true,
  requireStaffPin: false,
  happyHourEnabled: false,
  happyHourDiscountPercent: 15,
  announcementBanner: '',
  wifiName: 'SaffronEmber-Guest',
  wifiPassword: 'dine3d2026',
  brandAccent: 'amber',
  activeBranchId: 'branch-indore-1',
  branches: DEFAULT_BRANCHES,
  adminPinHash: '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4',
  cashierPinHash: 'edee29f882543b956620b26d0ee0e7e950399b1c4222f5de05e06425b4c995e9',
  kitchenPinHash: '318aee3fed8c9d040d35a7fc1fa776fb31303833aa2de885354ddf3d44d8fb69',
};
