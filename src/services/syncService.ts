import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, onValue, ref, set, type Database } from 'firebase/database';
import { DEFAULT_MENU } from '../data/defaultMenu';
import {
  DEFAULT_SETTINGS,
  type AppState,
  type CardTerminalRequest,
  type CartItem,
  type MenuItem,
  type Order,
  type OrderItemSnapshot,
  type PaymentMethod,
  type RestaurantSettings,
  type SyncMode,
  type TableBill,
} from '../types';
import {
  calculateBillTotals,
  generateId,
  generateInvoiceNumber,
  safeStorageGet,
  safeStorageSet,
} from '../utils/format';

const STORAGE_KEY = 'dine3d_app_state_v1';
const CHANNEL_NAME = 'dine3d_realtime_sync_v1';
const FB_ROOT = 'dine3d';

type StateListener = (state: AppState) => void;

function createInitialState(): AppState {
  return {
    settings: { ...DEFAULT_SETTINGS },
    menu: DEFAULT_MENU.map((m) => ({ ...m })),
    orders: [],
    bills: [],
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
    },
    menu: Array.isArray(raw.menu) && raw.menu.length > 0 ? raw.menu : base.menu,
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    bills: Array.isArray(raw.bills) ? raw.bills : [],
    terminalRequest: raw.terminalRequest ?? null,
  };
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
  const dbUrl = import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined;
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  if (!dbUrl || !apiKey || !projectId) return null;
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
              // Seed initial Firebase state once
              void set(rootRef, this.state);
              return;
            }
            this.state = sanitizeState({
              settings: (val.settings as RestaurantSettings | undefined) ?? this.state.settings,
              menu: firebaseList<MenuItem>(val.menu),
              orders: firebaseList<Order>(val.orders),
              bills: firebaseList<TableBill>(val.bills),
              terminalRequest: (val.terminalRequest as CardTerminalRequest | null) ?? null,
            });
            safeStorageSet(STORAGE_KEY, this.state);
            this.emit();
          },
          () => {
            // Fallback cleanly if Firebase rules reject read
            this.mode = 'DEMO';
            this.emit();
          }
        );
      } catch {
        this.mode = 'DEMO';
      }
    }

    // BroadcastChannel + storage fallback always active in DEMO mode (and for instant local echo)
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
              // Ignore malformed storage payload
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
        // Protect listener loop
      }
    }
  }

  private persist(next: AppState): void {
    this.state = next;
    safeStorageSet(STORAGE_KEY, next);
    if (this.mode === 'LIVE' && this.db) {
      void set(ref(this.db, FB_ROOT), next).catch(() => {
        // Keep local copy even on transient offline state
      });
    } else {
      try {
        this.channel?.postMessage({ type: 'SYNC_STATE', payload: next });
      } catch {
        // Ignore BroadcastChannel errors
      }
    }
    this.emit();
  }

  /**
   * Recalculates every order line item from canonical menu prices
   * so tampered client totals are never trusted.
   */
  public placeOrder(params: {
    tableNumber: number;
    cartItems: CartItem[];
    preferredPayment: PaymentMethod;
  }): Order | null {
    if (params.cartItems.length === 0) return null;

    const menuMap = new Map(this.state.menu.map((m) => [m.id, m]));
    const validatedItems: OrderItemSnapshot[] = [];

    for (const cartItem of params.cartItems) {
      const canonicalDish = menuMap.get(cartItem.dishId);
      if (!canonicalDish || !canonicalDish.inStock) continue;

      const qty = Math.max(1, Math.min(30, Math.floor(cartItem.quantity)));
      const validCustomMap = new Map(canonicalDish.customizations.map((c) => [c.id, c]));
      const verifiedCustoms = cartItem.selectedCustomizations
        .map((c) => validCustomMap.get(c.id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c));

      const unitPrice =
        canonicalDish.price + verifiedCustoms.reduce((acc, c) => acc + c.priceDelta, 0);
      validatedItems.push({
        dishId: canonicalDish.id,
        name: canonicalDish.name,
        unitPrice,
        quantity: qty,
        selectedCustomizations: verifiedCustoms,
        note: cartItem.note.trim().slice(0, 140),
        isVeg: canonicalDish.isVeg,
        lineTotal: Number((unitPrice * qty).toFixed(2)),
      });
    }

    if (validatedItems.length === 0) return null;

    const activeRounds = this.state.orders.filter(
      (o) => o.tableNumber === params.tableNumber && o.status !== 'PAID'
    );
    const roundNumber = activeRounds.length + 1;
    const subtotal = Number(validatedItems.reduce((acc, i) => acc + i.lineTotal, 0).toFixed(2));

    const newOrder: Order = {
      id: generateId('ord'),
      tableNumber: params.tableNumber,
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
      params.preferredPayment
    );

    this.persist({
      ...this.state,
      orders: nextOrders,
      bills: nextBills,
    });
    return newOrder;
  }

  private syncOpenBillForTable(
    orders: Order[],
    bills: TableBill[],
    tableNumber: number,
    preferredPayment?: PaymentMethod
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
    const totals = calculateBillTotals(combinedItems, this.state.settings.gstPercent);

    if (existingOpen) {
      return bills.map((b) =>
        b.id === existingOpen.id
          ? {
              ...b,
              orderIds: unpaidOrders.map((o) => o.id),
              items: combinedItems,
              subtotal: totals.subtotal,
              gstPercent: totals.gstPercent,
              cgst: totals.cgst,
              sgst: totals.sgst,
              roundOff: totals.roundOff,
              grandTotal: totals.grandTotal,
              paymentMethod: preferredPayment ?? b.paymentMethod,
            }
          : b
      );
    }

    const newBill: TableBill = {
      id: generateId('bill'),
      invoiceNumber: generateInvoiceNumber(tableNumber),
      tableNumber,
      orderIds: unpaidOrders.map((o) => o.id),
      items: combinedItems,
      subtotal: totals.subtotal,
      gstPercent: totals.gstPercent,
      cgst: totals.cgst,
      sgst: totals.sgst,
      roundOff: totals.roundOff,
      grandTotal: totals.grandTotal,
      paymentMethod: preferredPayment ?? unpaidOrders[0].preferredPayment,
      status: 'OPEN',
      createdAt: Date.now(),
    };
    return [newBill, ...bills];
  }

  public updateOrderStatus(orderId: string, status: Order['status']): void {
    const now = Date.now();
    const nextOrders = this.state.orders.map((order) => {
      if (order.id !== orderId) return order;
      return {
        ...order,
        status,
        startedAt: status === 'IN_PROCESS' ? order.startedAt ?? now : order.startedAt,
        completedAt: status === 'COMPLETED' ? now : order.completedAt,
        acknowledgedAt: status === 'ACKNOWLEDGED' ? now : order.acknowledgedAt,
        snoozedUntil: status === 'ACKNOWLEDGED' || status === 'PAID' ? undefined : order.snoozedUntil,
        paidAt: status === 'PAID' ? now : order.paidAt,
      };
    });
    this.persist({
      ...this.state,
      orders: nextOrders,
    });
  }

  public snoozeOrder(orderId: string, durationSeconds: number): void {
    const until = Date.now() + Math.max(5, durationSeconds) * 1000;
    const nextOrders = this.state.orders.map((o) =>
      o.id === orderId ? { ...o, snoozedUntil: until } : o
    );
    this.persist({
      ...this.state,
      orders: nextOrders,
    });
  }

  public clearOrderSnooze(orderId: string): void {
    const nextOrders = this.state.orders.map((o) =>
      o.id === orderId ? { ...o, snoozedUntil: undefined } : o
    );
    this.persist({
      ...this.state,
      orders: nextOrders,
    });
  }

  public setBillPaymentMethod(billId: string, method: PaymentMethod): void {
    const nextBills = this.state.bills.map((b) =>
      b.id === billId && b.status === 'OPEN' ? { ...b, paymentMethod: method } : b
    );
    this.persist({
      ...this.state,
      bills: nextBills,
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
    const nextBills = this.state.bills.map((b) => (b.id === target.id ? updatedBill : b));
    this.persist({
      ...this.state,
      orders: nextOrders,
      bills: nextBills,
    });
    return updatedBill;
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
    // Recompute any open bills if GST percentage changed
    const nextBills = this.state.bills.map((b) => {
      if (b.status !== 'OPEN') return b;
      const totals = calculateBillTotals(b.items, nextSettings.gstPercent);
      return {
        ...b,
        gstPercent: totals.gstPercent,
        cgst: totals.cgst,
        sgst: totals.sgst,
        roundOff: totals.roundOff,
        grandTotal: totals.grandTotal,
      };
    });
    this.persist({
      ...this.state,
      settings: nextSettings,
      bills: nextBills,
    });
  }

  public upsertMenuItem(item: MenuItem): void {
    const exists = this.state.menu.some((m) => m.id === item.id);
    const nextMenu = exists
      ? this.state.menu.map((m) => (m.id === item.id ? item : m))
      : [...this.state.menu, item];
    this.persist({
      ...this.state,
      menu: nextMenu,
    });
  }

  public deleteMenuItem(itemId: string): void {
    if (this.state.menu.length <= 1) return;
    this.persist({
      ...this.state,
      menu: this.state.menu.filter((m) => m.id !== itemId),
    });
  }

  public resetDemoData(): void {
    const fresh = createInitialState();
    this.persist(fresh);
  }
}

export const syncService = new SyncService();
