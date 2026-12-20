import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, onValue, ref, set, type Database } from 'firebase/database';
import { DEFAULT_MENU } from '../data/defaultMenu';
import {
  DEFAULT_COUPONS,
  DEFAULT_GIFT_CARDS,
  DEFAULT_INGREDIENTS,
  DEFAULT_JUKEBOX,
  DEFAULT_SETTINGS,
  type AppState,
  type CardTerminalRequest,
  type CartItem,
  type CompLogEntry,
  type ExpenseEntry,
  type GiftCard,
  type JukeboxTrack,
  type PhotoReview,
  type ShiftHandover,
  type CouponCode,
  type DishReview,
  type IngredientItem,
  type LoyaltyAccount,
  type MenuItem,
  type Order,
  type OrderItemSnapshot,
  type OrderType,
  type PaymentMethod,
  type Reservation,
  type RestaurantSettings,
  type StaffShift,
  type SyncMode,
  type TableBill,
  type TableRequest,
  type TableRequestType,
  type WaitlistEntry,
} from '../types';
import {
  calculateBillTotals,
  generateId,
  generateInvoiceNumber,
  safeStorageGet,
  safeStorageSet,
} from '../utils/format';

const STORAGE_KEY = 'dine3d_app_state_v6';
const CHANNEL_NAME = 'dine3d_realtime_sync_v6';
const FB_ROOT = 'dine3d';

type StateListener = (state: AppState) => void;

function createInitialState(): AppState {
  return {
    settings: { ...DEFAULT_SETTINGS },
    menu: DEFAULT_MENU.map((m) => ({ ...m })),
    orders: [],
    bills: [],
    tableRequests: [],
    groupCarts: {},
    reviews: [],
    loyaltyAccounts: [],
    waitlist: [],
    reservations: [],
    ingredients: DEFAULT_INGREDIENTS.map((i) => ({ ...i })),
    coupons: DEFAULT_COUPONS.map((c) => ({ ...c })),
    staffShifts: [],
    pickupCounter: 100,
    compLogs: [],
    expenses: [],
    shiftHandovers: [],
    jukebox: DEFAULT_JUKEBOX.map((j) => ({ ...j })),
    photoReviews: [],
    giftCards: DEFAULT_GIFT_CARDS.map((g) => ({ ...g })),
    terminalRequest: null,
  };
}

function sanitizeState(raw: Partial<AppState> | null | undefined): AppState {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    settings: {
      ...base.settings,
      ...(raw.settings ?? {}),
      branches:
        Array.isArray(raw.settings?.branches) && raw.settings.branches.length > 0
          ? raw.settings.branches
          : base.settings.branches,
    },
    menu: Array.isArray(raw.menu) && raw.menu.length > 0
      ? raw.menu.filter(Boolean).map((m) => ({
          ...m,
          layerNames: Array.isArray(m.layerNames) ? m.layerNames : [],
          customizations: Array.isArray(m.customizations) ? m.customizations : [],
          dietaryTags: Array.isArray(m.dietaryTags) ? m.dietaryTags : [],
          allergens: Array.isArray(m.allergens) ? m.allergens : [],
          recipe: Array.isArray(m.recipe) ? m.recipe : [],
        }))
      : base.menu,
    orders: Array.isArray(raw.orders)
      ? raw.orders.filter(Boolean).map((o) => ({
          ...o,
          items: Array.isArray(o.items)
            ? o.items.filter(Boolean).map((i) => ({
                ...i,
                selectedCustomizations: Array.isArray(i.selectedCustomizations) ? i.selectedCustomizations : [],
              }))
            : [],
        }))
      : [],
    bills: Array.isArray(raw.bills)
      ? raw.bills.filter(Boolean).map((b) => ({
          ...b,
          orderIds: Array.isArray(b.orderIds) ? b.orderIds : [],
          items: Array.isArray(b.items)
            ? b.items.filter(Boolean).map((i) => ({
                ...i,
                selectedCustomizations: Array.isArray(i.selectedCustomizations) ? i.selectedCustomizations : [],
              }))
            : [],
          partialPayments: Array.isArray(b.partialPayments) ? b.partialPayments : [],
          tipAmount: b.tipAmount ?? 0,
          discountAmount: b.discountAmount ?? 0,
          billRequested: b.billRequested ?? false,
        }))
      : [],
    tableRequests: Array.isArray(raw.tableRequests) ? raw.tableRequests : [],
    groupCarts: raw.groupCarts && typeof raw.groupCarts === 'object'
      ? Object.fromEntries(
          Object.entries(raw.groupCarts).map(([k, list]) => [
            k,
            Array.isArray(list)
              ? list.filter(Boolean).map((ci) => ({
                  ...ci,
                  selectedCustomizations: Array.isArray(ci.selectedCustomizations) ? ci.selectedCustomizations : [],
                }))
              : [],
          ])
        )
      : {},
    reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
    loyaltyAccounts: Array.isArray(raw.loyaltyAccounts) ? raw.loyaltyAccounts : [],
    waitlist: Array.isArray(raw.waitlist) ? raw.waitlist : [],
    reservations: Array.isArray(raw.reservations) ? raw.reservations : [],
    ingredients:
      Array.isArray(raw.ingredients) && raw.ingredients.length > 0
        ? raw.ingredients
        : base.ingredients,
    coupons: Array.isArray(raw.coupons) && raw.coupons.length > 0 ? raw.coupons : base.coupons,
    staffShifts: Array.isArray(raw.staffShifts) ? raw.staffShifts : [],
    pickupCounter: typeof raw.pickupCounter === 'number' ? raw.pickupCounter : 100,
    compLogs: Array.isArray(raw.compLogs) ? raw.compLogs : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    shiftHandovers: Array.isArray(raw.shiftHandovers) ? raw.shiftHandovers : [],
    jukebox: Array.isArray(raw.jukebox) && raw.jukebox.length > 0 ? raw.jukebox : base.jukebox,
    photoReviews: Array.isArray(raw.photoReviews) ? raw.photoReviews : [],
    giftCards: Array.isArray(raw.giftCards) && raw.giftCards.length > 0 ? raw.giftCards : base.giftCards,
    terminalRequest: raw.terminalRequest ?? null,
  };
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function firebaseList<T>(val: unknown): T[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter(Boolean) as T[];
  if (typeof val === 'object') {
    return Object.values(val as Record<string, T>).filter(Boolean);
  }
  return [];
}

function getFirebaseConfig() {
  const dbUrl = (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined) || 'https://d-food-ecdbc-default-rtdb.firebaseio.com';
  const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || 'AIzaSyBFUnf9ganigQDJZFUrfTU3kLT56_ZEASU';
  const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || 'd-food-ecdbc';
  return {
    apiKey,
    authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || undefined,
    databaseURL: dbUrl,
    projectId,
    storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) || undefined,
    messagingSenderId:
      (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) || undefined,
    appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || undefined,
  };
}

class SyncService {
  private mode: SyncMode = 'DEMO';
  private state: AppState;
  private listeners = new Set<StateListener>();
  private channel: BroadcastChannel | null = null;
  private firebaseApp: FirebaseApp | null = null;
  private db: Database | null = null;
  private initialized = false;

  constructor() {
    this.state = sanitizeState(safeStorageGet<Partial<AppState> | null>(STORAGE_KEY, null));
    this.init();
  }

  private init(): void {
    if (this.initialized) return;
    this.initialized = true;

    const fbConfig = getFirebaseConfig();
    if (fbConfig) {
      try {
        this.firebaseApp = initializeApp(fbConfig);
        this.db = getDatabase(this.firebaseApp);
        this.mode = 'LIVE';

        const rootRef = ref(this.db, FB_ROOT);
        onValue(
          rootRef,
          (snapshot) => {
            const val = snapshot.val() as Partial<Record<keyof AppState, unknown>> | null;
            if (!val) {
              void set(rootRef, stripUndefined(this.state)).catch(() => {});
              return;
            }
            this.state = sanitizeState({
              settings: (val.settings as RestaurantSettings | undefined) ?? this.state.settings,
              menu: firebaseList<MenuItem>(val.menu),
              orders: firebaseList<Order>(val.orders),
              bills: firebaseList<TableBill>(val.bills),
              tableRequests: firebaseList<TableRequest>(val.tableRequests),
              groupCarts: (val.groupCarts as Record<string, CartItem[]> | undefined) ?? {},
              reviews: firebaseList<DishReview>(val.reviews),
              loyaltyAccounts: firebaseList<LoyaltyAccount>(val.loyaltyAccounts),
              waitlist: firebaseList<WaitlistEntry>(val.waitlist),
              reservations: firebaseList<Reservation>(val.reservations),
              ingredients: firebaseList<IngredientItem>(val.ingredients),
              coupons: firebaseList<CouponCode>(val.coupons),
              staffShifts: firebaseList<StaffShift>(val.staffShifts),
              pickupCounter:
                typeof val.pickupCounter === 'number'
                  ? val.pickupCounter
                  : this.state.pickupCounter,
              compLogs: firebaseList<CompLogEntry>(val.compLogs),
              expenses: firebaseList<ExpenseEntry>(val.expenses),
              shiftHandovers: firebaseList<ShiftHandover>(val.shiftHandovers),
              jukebox: firebaseList<JukeboxTrack>(val.jukebox),
              photoReviews: firebaseList<PhotoReview>(val.photoReviews),
              giftCards: firebaseList<GiftCard>(val.giftCards),
              terminalRequest: (val.terminalRequest as CardTerminalRequest | null) ?? null,
            });
            safeStorageSet(STORAGE_KEY, this.state);
            this.emit();
          },
          () => {
            this.mode = 'DEMO';
            this.emit();
          }
        );
      } catch {
        this.mode = 'DEMO';
      }
    }

    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          if (this.mode === 'LIVE') return;
          if (event.data?.type === 'SYNC_STATE' && event.data.payload) {
            this.state = sanitizeState(event.data.payload as Partial<AppState>);
            this.emit();
          }
        };
      }
    } catch {
      this.channel = null;
    }

    try {
      if (typeof window !== 'undefined') {
        window.addEventListener('storage', (event) => {
          if (this.mode === 'LIVE') return;
          if (event.key === STORAGE_KEY && event.newValue) {
            try {
              const parsed = JSON.parse(event.newValue) as Partial<AppState>;
              this.state = sanitizeState(parsed);
              this.emit();
            } catch {
              // Ignore
            }
          }
        });
      }
    } catch {
      // Ignore
    }
  }

  public getMode(): SyncMode {
    return this.mode;
  }

  public getState(): AppState {
    return this.state;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch {
        // Ignore listener error
      }
    }
  }

  private persist(next: AppState): void {
    this.state = next;
    safeStorageSet(STORAGE_KEY, next);
    if (this.mode === 'LIVE' && this.db) {
      void set(ref(this.db, FB_ROOT), stripUndefined(next)).catch(() => {
        // Keep local copy for offline queue
      });
    } else {
      try {
        this.channel?.postMessage({ type: 'SYNC_STATE', payload: next });
      } catch {
        // Ignore
      }
    }
    this.emit();
  }

  private recomputeBillTotals(b: TableBill, overrideDiscount?: number): TableBill {
    const subtotal = b.items.reduce((acc, i) => acc + i.lineTotal, 0);
    const happyDisc = this.state.settings.happyHourEnabled
      ? Math.round((subtotal * (this.state.settings.happyHourDiscountPercent || 0)) / 100)
      : 0;
    const baseDisc = overrideDiscount ?? b.discountAmount ?? 0;
    const totalDisc = Math.max(baseDisc, happyDisc);
    const totals = calculateBillTotals(b.items, this.state.settings.gstPercent, totalDisc);
    return {
      ...b,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      gstPercent: totals.gstPercent,
      cgst: totals.cgst,
      sgst: totals.sgst,
      roundOff: totals.roundOff,
      grandTotal: totals.grandTotal + (b.tipAmount ?? 0),
    };
  }

  public addToGroupCart(tableNumber: number, item: CartItem): void {
    const key = String(tableNumber);
    const current = this.state.groupCarts[key] ?? [];
    const existing = current.find((i) => i.cartKey === item.cartKey);
    const nextList = existing
      ? current.map((i) =>
          i.cartKey === item.cartKey
            ? { ...i, quantity: Math.min(30, i.quantity + item.quantity) }
            : i
        )
      : [...current, item];
    this.persist({
      ...this.state,
      groupCarts: {
        ...this.state.groupCarts,
        [key]: nextList,
      },
    });
  }

  public updateGroupCartQty(tableNumber: number, cartKey: string, delta: number): void {
    const key = String(tableNumber);
    const current = this.state.groupCarts[key] ?? [];
    const nextList = current
      .map((i) => (i.cartKey === cartKey ? { ...i, quantity: i.quantity + delta } : i))
      .filter((i) => i.quantity > 0);
    this.persist({
      ...this.state,
      groupCarts: {
        ...this.state.groupCarts,
        [key]: nextList,
      },
    });
  }

  public placeOrder(params: {
    tableNumber: number;
    cartItems: CartItem[];
    preferredPayment: PaymentMethod;
    orderType?: OrderType;
  }): Order | null {
    if (params.cartItems.length === 0) return null;

    const menuMap = new Map(this.state.menu.map((m) => [m.id, m]));
    const validatedItems: OrderItemSnapshot[] = [];
    const deductionMap = new Map<string, number>();

    for (const cartItem of params.cartItems) {
      const canonicalDish = menuMap.get(cartItem.dishId);
      if (!canonicalDish || !canonicalDish.inStock) continue;

      const qty = Math.max(1, Math.min(30, Math.floor(cartItem.quantity)));
      const validCustomMap = new Map(canonicalDish.customizations.map((c) => [c.id, c]));
      const verifiedCustoms = cartItem.selectedCustomizations
        .map((c) => validCustomMap.get(c.id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c));

      if (canonicalDish.recipe) {
        for (const usage of canonicalDish.recipe) {
          deductionMap.set(
            usage.ingredientId,
            (deductionMap.get(usage.ingredientId) ?? 0) + usage.qty * qty
          );
        }
      }

      const unitPrice =
        canonicalDish.price + verifiedCustoms.reduce((acc, c) => acc + c.priceDelta, 0);
      validatedItems.push({
        dishId: canonicalDish.id,
        name: canonicalDish.name,
        unitPrice,
        quantity: qty,
        selectedCustomizations: verifiedCustoms,
        note: cartItem.note.trim().slice(0, 140),
        spicePreference: cartItem.spicePreference,
        station: canonicalDish.station,
        isVeg: canonicalDish.isVeg,
        lineTotal: Number((unitPrice * qty).toFixed(2)),
        addedBy: cartItem.addedBy,
      });
    }

    if (validatedItems.length === 0) return null;

    const orderType: OrderType = params.orderType ?? 'DINE_IN';
    const nextPickupCounter =
      orderType === 'TAKEAWAY' ? this.state.pickupCounter + 1 : this.state.pickupCounter;
    const pickupToken = orderType === 'TAKEAWAY' ? `P-${nextPickupCounter}` : undefined;

    const activeRounds = this.state.orders.filter(
      (o) => o.tableNumber === params.tableNumber && o.status !== 'PAID'
    );
    const roundNumber = activeRounds.length + 1;
    const subtotal = Number(validatedItems.reduce((acc, i) => acc + i.lineTotal, 0).toFixed(2));

    const newOrder: Order = {
      id: generateId('ord'),
      tableNumber: params.tableNumber,
      orderType,
      pickupToken,
      roundNumber,
      items: validatedItems,
      subtotal,
      status: 'NEW',
      preferredPayment: params.preferredPayment,
      createdAt: Date.now(),
    };

    const nextOrders = [newOrder, ...this.state.orders];
    const nextBills = this.syncOpenBillForTable(
      nextOrders,
      this.state.bills,
      params.tableNumber,
      params.preferredPayment,
      orderType,
      pickupToken
    );

    const nextIngredients = this.state.ingredients.map((ing) => {
      const used = deductionMap.get(ing.id) ?? 0;
      if (used <= 0) return ing;
      return { ...ing, stock: Number(Math.max(0, ing.stock - used).toFixed(2)) };
    });

    const nextCarts = { ...this.state.groupCarts };
    delete nextCarts[String(params.tableNumber)];

    this.persist({
      ...this.state,
      orders: nextOrders,
      bills: nextBills,
      ingredients: nextIngredients,
      pickupCounter: nextPickupCounter,
      groupCarts: nextCarts,
    });
    return newOrder;
  }

  /** Called only when guest finishes eating and taps "Request Final Bill" */
  public requestBillForTable(tableNumber: number): void {
    const now = Date.now();
    const hasOpenBill = this.state.bills.some(
      (b) => b.tableNumber === tableNumber && b.status === 'OPEN'
    );
    const nextBills = hasOpenBill
      ? this.state.bills.map((b) =>
          b.tableNumber === tableNumber && b.status === 'OPEN'
            ? { ...b, billRequested: true, billRequestedAt: now }
            : b
        )
      : this.state.bills;

    const alreadyOpenReq = this.state.tableRequests.some(
      (r) => r.tableNumber === tableNumber && r.type === 'BILL' && r.status === 'OPEN'
    );
    const nextReqs = alreadyOpenReq
      ? this.state.tableRequests
      : [
          {
            id: generateId('treq'),
            tableNumber,
            type: 'BILL' as const,
            status: 'OPEN' as const,
            createdAt: now,
          },
          ...this.state.tableRequests,
        ];

    this.persist({
      ...this.state,
      bills: nextBills,
      tableRequests: nextReqs,
    });
  }

  public transferTable(fromTable: number, toTable: number): boolean {
    if (fromTable === toTable) return false;
    const hasSource = this.state.orders.some(
      (o) => o.tableNumber === fromTable && o.status !== 'PAID'
    );
    const hasDest = this.state.orders.some(
      (o) => o.tableNumber === toTable && o.status !== 'PAID'
    );
    if (!hasSource || hasDest) return false;

    const nextOrders = this.state.orders.map((o) =>
      o.tableNumber === fromTable && o.status !== 'PAID' ? { ...o, tableNumber: toTable } : o
    );
    const nextBills = this.state.bills.map((b) =>
      b.tableNumber === fromTable && b.status === 'OPEN'
        ? { ...b, tableNumber: toTable, invoiceNumber: generateInvoiceNumber(toTable) }
        : b
    );
    const nextReqs = this.state.tableRequests.map((r) =>
      r.tableNumber === fromTable && r.status === 'OPEN' ? { ...r, tableNumber: toTable } : r
    );
    this.persist({
      ...this.state,
      orders: nextOrders,
      bills: nextBills,
      tableRequests: nextReqs,
    });
    return true;
  }

  public mergeTables(sourceTable: number, targetTable: number): boolean {
    if (sourceTable === targetTable) return false;
    const sourceOpenBill = this.state.bills.find(
      (b) => b.tableNumber === sourceTable && b.status === 'OPEN'
    );
    const targetOpenBill = this.state.bills.find(
      (b) => b.tableNumber === targetTable && b.status === 'OPEN'
    );
    if (!sourceOpenBill || !targetOpenBill) return false;

    const nextOrders = this.state.orders.map((o) =>
      o.tableNumber === sourceTable && o.status !== 'PAID' ? { ...o, tableNumber: targetTable } : o
    );
    const combinedItems = [...targetOpenBill.items, ...sourceOpenBill.items];
    const combinedIds = Array.from(new Set([...targetOpenBill.orderIds, ...sourceOpenBill.orderIds]));
    const mergedBill = this.recomputeBillTotals({
      ...targetOpenBill,
      orderIds: combinedIds,
      items: combinedItems,
      billRequested: targetOpenBill.billRequested || sourceOpenBill.billRequested,
    });
    const nextBills = this.state.bills
      .filter((b) => b.id !== sourceOpenBill.id)
      .map((b) => (b.id === targetOpenBill.id ? mergedBill : b));
    const nextReqs = this.state.tableRequests.map((r) =>
      r.tableNumber === sourceTable && r.status === 'OPEN' ? { ...r, tableNumber: targetTable } : r
    );

    this.persist({
      ...this.state,
      orders: nextOrders,
      bills: nextBills,
      tableRequests: nextReqs,
    });
    return true;
  }

  public addTableRequest(tableNumber: number, type: TableRequestType): TableRequest {
    if (type === 'BILL') {
      this.requestBillForTable(tableNumber);
      return {
        id: generateId('treq'),
        tableNumber,
        type: 'BILL',
        status: 'OPEN',
        createdAt: Date.now(),
      };
    }
    const req: TableRequest = {
      id: generateId('treq'),
      tableNumber,
      type,
      status: 'OPEN',
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      tableRequests: [req, ...this.state.tableRequests],
    });
    return req;
  }

  public resolveTableRequest(reqId: string): void {
    this.persist({
      ...this.state,
      tableRequests: this.state.tableRequests.map((r) =>
        r.id === reqId ? { ...r, status: 'RESOLVED' as const, resolvedAt: Date.now() } : r
      ),
    });
  }

  private syncOpenBillForTable(
    orders: Order[],
    bills: TableBill[],
    tableNumber: number,
    preferredPayment?: PaymentMethod,
    orderType?: OrderType,
    pickupToken?: string
  ): TableBill[] {
    const unpaidOrders = orders.filter(
      (o) => o.tableNumber === tableNumber && o.status !== 'PAID'
    );
    if (unpaidOrders.length === 0) return bills;

    const existingOpen = bills.find((b) => b.tableNumber === tableNumber && b.status === 'OPEN');
    const combinedItems = unpaidOrders
      .slice()
      .sort((a, b) => a.createdAt - b.createdAt)
      .flatMap((o) => o.items);

    if (existingOpen) {
      return bills.map((b) => {
        if (b.id !== existingOpen.id) return b;
        return this.recomputeBillTotals({
          ...b,
          orderIds: unpaidOrders.map((o) => o.id),
          items: combinedItems,
          orderType: orderType ?? b.orderType,
          pickupToken: pickupToken ?? b.pickupToken,
          paymentMethod: preferredPayment ?? b.paymentMethod,
        });
      });
    }

    const baseDraft: TableBill = {
      id: generateId('bill'),
      invoiceNumber: generateInvoiceNumber(tableNumber),
      tableNumber,
      orderType: orderType ?? 'DINE_IN',
      pickupToken,
      orderIds: unpaidOrders.map((o) => o.id),
      items: combinedItems,
      subtotal: 0,
      discountAmount: 0,
      gstPercent: this.state.settings.gstPercent,
      cgst: 0,
      sgst: 0,
      roundOff: 0,
      tipAmount: 0,
      grandTotal: 0,
      paymentMethod: preferredPayment ?? unpaidOrders[0].preferredPayment,
      status: 'OPEN',
      billRequested: orderType === 'TAKEAWAY',
      billRequestedAt: orderType === 'TAKEAWAY' ? Date.now() : undefined,
      createdAt: Date.now(),
    };
    return [this.recomputeBillTotals(baseDraft), ...bills];
  }

  public setBillTip(billId: string, tipAmount: number): void {
    const safeTip = Math.max(0, Math.round(tipAmount));
    this.persist({
      ...this.state,
      bills: this.state.bills.map((b) =>
        b.id === billId && b.status === 'OPEN'
          ? this.recomputeBillTotals({ ...b, tipAmount: safeTip })
          : b
      ),
    });
  }

  public applyCouponToBill(billId: string, rawCode: string): { ok: boolean; msg: string } {
    const code = rawCode.trim().toUpperCase();
    const coupon = this.state.coupons.find((c) => c.active && c.code.toUpperCase() === code);
    const bill = this.state.bills.find((b) => b.id === billId && b.status === 'OPEN');
    if (!bill) return { ok: false, msg: 'No open bill found.' };
    if (!coupon) {
      const gc = this.state.giftCards.find((g) => g.active && g.code.toUpperCase() === code);
      if (gc) {
        this.persist({
          ...this.state,
          giftCards: this.state.giftCards.map((g) => (g.id === gc.id ? { ...g, active: false } : g)),
          bills: this.state.bills.map((b) =>
            b.id === billId
              ? this.recomputeBillTotals({ ...b, couponCode: gc.code }, (b.discountAmount ?? 0) + gc.value)
              : b
          ),
        });
        return { ok: true, msg: `Gift Card ${gc.code} applied (−₹${gc.value})!` };
      }
      return { ok: false, msg: 'Invalid or inactive coupon / gift card.' };
    }
    if (bill.subtotal < coupon.minSubtotal) {
      return { ok: false, msg: `Minimum order ₹${coupon.minSubtotal} required.` };
    }
    const disc =
      coupon.type === 'PERCENT'
        ? Math.round((bill.subtotal * coupon.value) / 100)
        : coupon.value;
    this.persist({
      ...this.state,
      bills: this.state.bills.map((b) =>
        b.id === billId
          ? this.recomputeBillTotals({ ...b, couponCode: coupon.code }, disc)
          : b
      ),
    });
    return { ok: true, msg: `Applied ${coupon.code} (−₹${disc})!` };
  }

  public redeemLoyaltyOnBill(
    billId: string,
    phone: string,
    birthday?: string
  ): { ok: boolean; msg: string } {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) return { ok: false, msg: 'Enter a 10-digit mobile number.' };
    const bill = this.state.bills.find((b) => b.id === billId && b.status === 'OPEN');
    if (!bill) return { ok: false, msg: 'No open bill.' };

    const acct = this.state.loyaltyAccounts.find((a) => a.phone === cleanPhone);
    const redeem = acct ? Math.min(acct.points, Math.floor(bill.subtotal * 0.2)) : 0;

    let nextLoyalty = this.state.loyaltyAccounts;
    if (birthday) {
      if (acct) {
        nextLoyalty = nextLoyalty.map((a) =>
          a.phone === cleanPhone ? { ...a, birthday } : a
        );
      } else {
        nextLoyalty = [
          { phone: cleanPhone, points: 0, visits: 0, lastVisitAt: Date.now(), birthday },
          ...nextLoyalty,
        ];
      }
    }

    this.persist({
      ...this.state,
      loyaltyAccounts: nextLoyalty,
      bills: this.state.bills.map((b) =>
        b.id === billId
          ? this.recomputeBillTotals(
              { ...b, loyaltyPhone: cleanPhone, loyaltyPointsRedeemed: redeem },
              (b.discountAmount ?? 0) + redeem
            )
          : b
      ),
    });
    if (acct && redeem > 0) {
      return { ok: true, msg: `Redeemed ${redeem} loyalty pts (−₹${redeem})!` };
    }
    return { ok: true, msg: `Phone linked! You'll earn 5 pts per ₹100 on this bill.` };
  }

  public updateOrderStatus(orderId: string, status: Order['status']): void {
    const now = Date.now();
    this.persist({
      ...this.state,
      orders: this.state.orders.map((order) => {
        if (order.id !== orderId) return order;
        return {
          ...order,
          status,
          startedAt: status === 'IN_PROCESS' ? order.startedAt ?? now : order.startedAt,
          completedAt: status === 'COMPLETED' ? now : order.completedAt,
          acknowledgedAt: status === 'ACKNOWLEDGED' ? now : order.acknowledgedAt,
          snoozedUntil:
            status === 'ACKNOWLEDGED' || status === 'PAID' ? undefined : order.snoozedUntil,
          paidAt: status === 'PAID' ? now : order.paidAt,
        };
      }),
    });
  }

  public snoozeOrder(orderId: string, durationSeconds: number): void {
    const until = Date.now() + Math.max(5, durationSeconds) * 1000;
    this.persist({
      ...this.state,
      orders: this.state.orders.map((o) =>
        o.id === orderId ? { ...o, snoozedUntil: until } : o
      ),
    });
  }

  public setBillPaymentMethod(billId: string, method: PaymentMethod): void {
    this.persist({
      ...this.state,
      bills: this.state.bills.map((b) =>
        b.id === billId && b.status === 'OPEN' ? { ...b, paymentMethod: method } : b
      ),
    });
  }

  public markBillPaid(params: {
    billId: string;
    paymentMethod: PaymentMethod;
    rrn?: string;
    authCode?: string;
    cashReceived?: number;
    changeReturned?: number;
  }): TableBill | null {
    const target = this.state.bills.find((b) => b.id === params.billId);
    if (!target) return null;
    const now = Date.now();
    const updatedBill: TableBill = {
      ...target,
      paymentMethod: params.paymentMethod,
      status: 'PAID',
      paidAt: now,
      rrn: params.rrn,
      authCode: params.authCode,
      cashReceived: params.cashReceived,
      changeReturned: params.changeReturned,
    };

    const orderIdSet = new Set(target.orderIds);
    const nextOrders = this.state.orders.map((o) =>
      orderIdSet.has(o.id) || (o.tableNumber === target.tableNumber && o.status !== 'PAID')
        ? { ...o, status: 'PAID' as const, paidAt: now, billId: target.id, snoozedUntil: undefined }
        : o
    );

    const nextRequests = this.state.tableRequests.map((r) =>
      r.tableNumber === target.tableNumber && r.type === 'BILL' && r.status === 'OPEN'
        ? { ...r, status: 'RESOLVED' as const, resolvedAt: now }
        : r
    );

    let nextLoyalty = this.state.loyaltyAccounts;
    if (target.loyaltyPhone) {
      const earned = Math.floor(target.grandTotal / 100) * 5;
      const spent = target.loyaltyPointsRedeemed ?? 0;
      const exists = nextLoyalty.some((a) => a.phone === target.loyaltyPhone);
      if (exists) {
        nextLoyalty = nextLoyalty.map((a) =>
          a.phone === target.loyaltyPhone
            ? {
                ...a,
                points: Math.max(0, a.points - spent + earned),
                visits: a.visits + 1,
                lastVisitAt: now,
              }
            : a
        );
      } else {
        nextLoyalty = [
          {
            phone: target.loyaltyPhone,
            points: earned,
            visits: 1,
            lastVisitAt: now,
          },
          ...nextLoyalty,
        ];
      }
    }

    this.persist({
      ...this.state,
      orders: nextOrders,
      bills: this.state.bills.map((b) => (b.id === target.id ? updatedBill : b)),
      tableRequests: nextRequests,
      loyaltyAccounts: nextLoyalty,
    });
    return updatedBill;
  }

  public addDishReview(review: Omit<DishReview, 'id' | 'createdAt'>): void {
    const entry: DishReview = {
      ...review,
      id: generateId('rev'),
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      reviews: [entry, ...this.state.reviews].slice(0, 120),
    });
  }

  public addWaitlistEntry(name: string, phone: string, partySize: number): void {
    const entry: WaitlistEntry = {
      id: generateId('wl'),
      name: name.trim(),
      phone: phone.trim(),
      partySize: Math.max(1, Math.min(20, partySize)),
      status: 'WAITING',
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      waitlist: [entry, ...this.state.waitlist],
    });
  }

  public updateWaitlistStatus(id: string, status: WaitlistEntry['status']): void {
    this.persist({
      ...this.state,
      waitlist: this.state.waitlist.map((w) => (w.id === id ? { ...w, status } : w)),
    });
  }

  public addReservation(params: Omit<Reservation, 'id' | 'status' | 'createdAt'>): void {
    const entry: Reservation = {
      ...params,
      id: generateId('res'),
      name: params.name.trim(),
      phone: params.phone.trim(),
      preOrderNote: params.preOrderNote.trim(),
      partySize: Math.max(1, Math.min(24, params.partySize)),
      status: 'PENDING',
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      reservations: [entry, ...this.state.reservations],
    });
  }

  public updateReservationStatus(
    id: string,
    status: Reservation['status'],
    tableNumber?: number
  ): void {
    this.persist({
      ...this.state,
      reservations: this.state.reservations.map((r) =>
        r.id === id ? { ...r, status, tableNumber: tableNumber ?? r.tableNumber } : r
      ),
    });
  }

  public restockIngredient(id: string, addQty: number): void {
    this.persist({
      ...this.state,
      ingredients: this.state.ingredients.map((ing) =>
        ing.id === id
          ? { ...ing, stock: Number(Math.max(0, ing.stock + addQty).toFixed(2)) }
          : ing
      ),
    });
  }

  public upsertIngredient(item: IngredientItem): void {
    const exists = this.state.ingredients.some((i) => i.id === item.id);
    this.persist({
      ...this.state,
      ingredients: exists
        ? this.state.ingredients.map((i) => (i.id === item.id ? item : i))
        : [...this.state.ingredients, item],
    });
  }

  public toggleDishStock(dishId: string): void {
    this.persist({
      ...this.state,
      menu: this.state.menu.map((m) => (m.id === dishId ? { ...m, inStock: !m.inStock } : m)),
    });
  }

  public upsertCoupon(coupon: CouponCode): void {
    const exists = this.state.coupons.some((c) => c.id === coupon.id);
    this.persist({
      ...this.state,
      coupons: exists
        ? this.state.coupons.map((c) => (c.id === coupon.id ? coupon : c))
        : [coupon, ...this.state.coupons],
    });
  }

  public deleteCoupon(id: string): void {
    this.persist({
      ...this.state,
      coupons: this.state.coupons.filter((c) => c.id !== id),
    });
  }

  public punchStaffShift(staffName: string, role: StaffShift['role']): 'IN' | 'OUT' {
    const clean = staffName.trim();
    const active = this.state.staffShifts.find(
      (s) => s.staffName.toLowerCase() === clean.toLowerCase() && s.role === role && !s.clockOutAt
    );
    if (active) {
      this.persist({
        ...this.state,
        staffShifts: this.state.staffShifts.map((s) =>
          s.id === active.id ? { ...s, clockOutAt: Date.now() } : s
        ),
      });
      return 'OUT';
    }
    const shift: StaffShift = {
      id: generateId('shf'),
      staffName: clean,
      role,
      clockInAt: Date.now(),
    };
    this.persist({
      ...this.state,
      staffShifts: [shift, ...this.state.staffShifts],
    });
    return 'IN';
  }

  public setTerminalRequest(req: CardTerminalRequest | null): void {
    this.persist({
      ...this.state,
      terminalRequest: req,
    });
  }

  public updateSettings(partial: Partial<RestaurantSettings>): void {
    const nextSettings: RestaurantSettings = {
      ...this.state.settings,
      ...partial,
    };
    this.state = { ...this.state, settings: nextSettings };
    const nextBills = this.state.bills.map((b) =>
      b.status === 'OPEN' ? this.recomputeBillTotals(b) : b
    );
    this.persist({
      ...this.state,
      settings: nextSettings,
      bills: nextBills,
    });
  }

  public upsertMenuItem(item: MenuItem): void {
    const exists = this.state.menu.some((m) => m.id === item.id);
    this.persist({
      ...this.state,
      menu: exists
        ? this.state.menu.map((m) => (m.id === item.id ? item : m))
        : [...this.state.menu, item],
    });
  }

  public deleteMenuItem(itemId: string): void {
    if (this.state.menu.length <= 1) return;
    this.persist({
      ...this.state,
      menu: this.state.menu.filter((m) => m.id !== itemId),
    });
  }

  public unlockGameReward(tableNumber: number, code = 'GAME5'): void {
    const exists = this.state.coupons.some((c) => c.code.toUpperCase() === code.toUpperCase());
    const nextCoupons = exists
      ? this.state.coupons
      : [
          {
            id: generateId('cpn'),
            code: code.toUpperCase(),
            type: 'PERCENT' as const,
            value: 5,
            minSubtotal: 0,
            active: true,
          },
          ...this.state.coupons,
        ];
    const openBill = this.state.bills.find(
      (b) => b.tableNumber === tableNumber && b.status === 'OPEN'
    );
    const nextBills = openBill
      ? this.state.bills.map((b) => {
          if (b.id !== openBill.id) return b;
          const disc = Math.round((b.subtotal * 5) / 100);
          return this.recomputeBillTotals(
            { ...b, couponCode: code.toUpperCase() },
            Math.max(b.discountAmount ?? 0, disc)
          );
        })
      : this.state.bills;
    this.persist({
      ...this.state,
      coupons: nextCoupons,
      bills: nextBills,
    });
  }

  public addPartialPayment(billId: string, method: PaymentMethod, amount: number): boolean {
    const safeAmt = Math.max(0, Math.round(amount));
    const bill = this.state.bills.find((b) => b.id === billId && b.status === 'OPEN');
    if (!bill || safeAmt <= 0) return false;
    const prev = bill.partialPayments ?? [];
    const nextPartials = [...prev, { method, amount: safeAmt, at: Date.now() }];
    const paidSum = nextPartials.reduce((a, p) => a + p.amount, 0);

    if (paidSum >= bill.grandTotal) {
      this.persist({
        ...this.state,
        bills: this.state.bills.map((b) =>
          b.id === billId ? { ...b, partialPayments: nextPartials } : b
        ),
      });
      this.markBillPaid({ billId, paymentMethod: method });
      return true;
    }
    this.persist({
      ...this.state,
      bills: this.state.bills.map((b) =>
        b.id === billId ? { ...b, partialPayments: nextPartials } : b
      ),
    });
    return false;
  }

  public compBillItem(billId: string, itemIndex: number, reason: string): void {
    const bill = this.state.bills.find((b) => b.id === billId && b.status === 'OPEN');
    if (!bill || !bill.items[itemIndex]) return;
    const targetItem = bill.items[itemIndex];
    const log: CompLogEntry = {
      id: generateId('cmp'),
      billId,
      tableNumber: bill.tableNumber,
      itemName: targetItem.name,
      amount: targetItem.lineTotal,
      reason: reason.trim() || 'Guest goodwill',
      createdAt: Date.now(),
    };
    const nextBills = this.state.bills.map((b) =>
      b.id === billId
        ? this.recomputeBillTotals(
            { ...b, compAmount: (b.compAmount ?? 0) + targetItem.lineTotal },
            (b.discountAmount ?? 0) + targetItem.lineTotal
          )
        : b
    );
    this.persist({
      ...this.state,
      bills: nextBills,
      compLogs: [log, ...this.state.compLogs],
    });
  }

  public addExpense(title: string, amount: number, category: ExpenseEntry['category']): void {
    if (!title.trim() || amount <= 0) return;
    const entry: ExpenseEntry = {
      id: generateId('exp'),
      title: title.trim(),
      amount: Math.round(amount),
      category,
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      expenses: [entry, ...this.state.expenses],
    });
  }

  public recordShiftHandover(cashierName: string, expectedCash: number, actualCash: number): void {
    const entry: ShiftHandover = {
      id: generateId('hnd'),
      cashierName: cashierName.trim() || 'Cashier',
      expectedCash: Math.round(expectedCash),
      actualCash: Math.round(actualCash),
      diff: Math.round(actualCash - expectedCash),
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      shiftHandovers: [entry, ...this.state.shiftHandovers],
    });
  }

  public voteJukebox(id: string): void {
    this.persist({
      ...this.state,
      jukebox: this.state.jukebox.map((t) => (t.id === id ? { ...t, votes: t.votes + 1 } : t)),
    });
  }

  public addJukeboxTrack(title: string): void {
    if (!title.trim()) return;
    const track: JukeboxTrack = {
      id: generateId('trk'),
      title: title.trim().slice(0, 60),
      votes: 1,
      status: 'VOTING',
    };
    this.persist({
      ...this.state,
      jukebox: [...this.state.jukebox, track],
    });
  }

  public setJukeboxStatus(id: string, status: JukeboxTrack['status']): void {
    this.persist({
      ...this.state,
      jukebox: this.state.jukebox.map((t) => {
        if (t.id === id) return { ...t, status };
        if (status === 'PLAYING' && t.status === 'PLAYING') return { ...t, status: 'DONE' };
        return t;
      }),
    });
  }

  public addPhotoReview(
    tableNumber: number,
    dishName: string,
    caption: string,
    imageDataUrl: string
  ): void {
    const entry: PhotoReview = {
      id: generateId('phr'),
      tableNumber,
      dishName,
      caption: caption.trim().slice(0, 120),
      imageDataUrl,
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      photoReviews: [entry, ...this.state.photoReviews].slice(0, 24),
    });
  }

  public upsertGiftCard(card: GiftCard): void {
    const exists = this.state.giftCards.some((g) => g.id === card.id);
    this.persist({
      ...this.state,
      giftCards: exists
        ? this.state.giftCards.map((g) => (g.id === card.id ? card : g))
        : [card, ...this.state.giftCards],
    });
  }

  public logAggregatorOrder(source: 'ZOMATO' | 'SWIGGY', dishName: string, total: number): void {
    const refToken = `${source === 'ZOMATO' ? 'ZOM' : 'SWG'}-${Math.floor(100 + Math.random() * 899)}`;
    const ord: Order = {
      id: generateId('ord'),
      tableNumber: 0,
      orderType: source,
      pickupToken: refToken,
      roundNumber: 1,
      items: [
        {
          dishId: 'external',
          name: dishName.trim() || `${source} Online Order`,
          unitPrice: Math.round(total),
          quantity: 1,
          selectedCustomizations: [],
          note: `${source} Aggregator Order`,
          isVeg: true,
          lineTotal: Math.round(total),
        },
      ],
      subtotal: Math.round(total),
      status: 'NEW',
      preferredPayment: 'UPI',
      createdAt: Date.now(),
    };
    this.persist({
      ...this.state,
      orders: [ord, ...this.state.orders],
    });
  }

  public resetDemoData(): void {
    this.persist(createInitialState());
  }
}

export const syncService = new SyncService();
