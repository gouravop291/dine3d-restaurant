import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Flame,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Smartphone,
  CreditCard,
  Banknote,
  Volume2,
  X,
  AlarmClock,
  Hand,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import type {
  AppState,
  CartItem,
  CustomizationOption,
  Language,
  MenuCategory,
  MenuItem,
  Order,
  PaymentMethod,
  TableRequestType,
} from '../types';
import { FoodViewer3D } from './FoodViewer3D';
import { syncService } from '../services/syncService';
import {
  calculateBillTotals,
  formatCountdown,
  formatINR,
  formatINRShort,
  formatTime,
} from '../utils/format';
import {
  playSnoozeTick,
  requestNotificationPermission,
  showBrowserNotification,
  startReadyBuzzLoop,
  stopReadyBuzzLoop,
  unlockAudio,
} from '../utils/audio';
import { getT } from '../utils/i18n';
import { buildWhatsAppBillUrl } from '../utils/whatsapp';

interface CustomerMenuViewProps {
  state: AppState;
  tableNumber: number;
  lang: Language;
}

const CATEGORIES: ('All' | MenuCategory)[] = [
  'All',
  'Starters',
  'Mains',
  'Fast Food',
  'Drinks',
  'Desserts',
];

function statusLabel(status: Order['status']): string {
  switch (status) {
    case 'NEW':
      return 'Sent to Cashier';
    case 'IN_PROCESS':
      return 'In Process';
    case 'COMPLETED':
      return 'Ready to Collect!';
    case 'ACKNOWLEDGED':
      return 'Enjoying Meal';
    case 'PAID':
      return 'Paid';
  }
}

export function CustomerMenuView({ state, tableNumber, lang }: CustomerMenuViewProps) {
  const t = getT(lang);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | MenuCategory>('All');
  const [vegOnly, setVegOnly] = useState(false);

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [selectedCustoms, setSelectedCustoms] = useState<CustomizationOption[]>([]);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [preferredPayment, setPreferredPayment] = useState<PaymentMethod>('UPI');
  const [keepSoundActive, setKeepSoundActive] = useState(true);
  const [orderToast, setOrderToast] = useState<string | null>(null);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const buzzingOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const tableOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.tableNumber === tableNumber)
        .sort((a, b) => b.createdAt - a.createdAt),
    [state.orders, tableNumber]
  );

  const activeTableOrders = useMemo(
    () => tableOrders.filter((o) => o.status !== 'PAID'),
    [tableOrders]
  );

  const openBill = useMemo(
    () => state.bills.find((b) => b.tableNumber === tableNumber && b.status === 'OPEN') ?? null,
    [state.bills, tableNumber]
  );

  const latestPaidBill = useMemo(
    () =>
      state.bills
        .filter((b) => b.tableNumber === tableNumber && b.status === 'PAID')
        .sort((a, b) => (b.paidAt ?? 0) - (a.paidAt ?? 0))[0] ?? null,
    [state.bills, tableNumber]
  );

  const readyToBuzzOrder = useMemo(
    () =>
      tableOrders.find(
        (o) => o.status === 'COMPLETED' && (!o.snoozedUntil || o.snoozedUntil <= now)
      ) ?? null,
    [tableOrders, now]
  );

  const snoozedOrder = useMemo(
    () =>
      tableOrders.find(
        (o) => o.status === 'COMPLETED' && o.snoozedUntil && o.snoozedUntil > now
      ) ?? null,
    [tableOrders, now]
  );

  useEffect(() => {
    if (readyToBuzzOrder) {
      if (buzzingOrderIdRef.current !== readyToBuzzOrder.id) {
        buzzingOrderIdRef.current = readyToBuzzOrder.id;
        startReadyBuzzLoop(keepSoundActive && state.settings.soundEnabled);
        showBrowserNotification(
          `${t.orderReady} Table ${tableNumber}`,
          `Round #${readyToBuzzOrder.roundNumber} is ready to collect at the counter.`
        );
      }
    } else if (buzzingOrderIdRef.current) {
      buzzingOrderIdRef.current = null;
      stopReadyBuzzLoop();
    }
    return () => {
      stopReadyBuzzLoop();
    };
  }, [readyToBuzzOrder, keepSoundActive, state.settings.soundEnabled, tableNumber, t.orderReady]);

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.menu.filter((item) => {
      if (vegOnly && !item.isVeg) return false;
      if (category !== 'All' && item.category !== category) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.shortDesc.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.menu, search, category, vegOnly]);

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartDishIds = useMemo(() => new Set(cart.map((c) => c.dishId)), [cart]);

  // Smart upsell suggestions (drinks/sides/desserts not already in cart)
  const upsellItems = useMemo(
    () =>
      state.menu
        .filter(
          (m) =>
            m.inStock &&
            !cartDishIds.has(m.id) &&
            (m.category === 'Drinks' || m.category === 'Desserts' || m.preset === 'fries')
        )
        .slice(0, 3),
    [state.menu, cartDishIds]
  );

  const cartSnapshots = useMemo(
    () =>
      cart.map((c) => ({
        dishId: c.dishId,
        name: c.name,
        unitPrice: c.unitPrice,
        quantity: c.quantity,
        selectedCustomizations: c.selectedCustomizations,
        note: c.note,
        isVeg: c.isVeg,
        lineTotal: Number((c.unitPrice * c.quantity).toFixed(2)),
      })),
    [cart]
  );
  const cartTotals = useMemo(
    () => calculateBillTotals(cartSnapshots, state.settings.gstPercent),
    [cartSnapshots, state.settings.gstPercent]
  );

  const openDishModal = (dish: MenuItem) => {
    setSelectedDish(dish);
    setSelectedCustoms([]);
    setNote('');
    setQty(1);
  };

  const toggleCustom = (opt: CustomizationOption) => {
    setSelectedCustoms((prev) =>
      prev.some((c) => c.id === opt.id) ? prev.filter((c) => c.id !== opt.id) : [...prev, opt]
    );
  };

  const selectedUnitPrice = selectedDish
    ? selectedDish.price + selectedCustoms.reduce((acc, c) => acc + c.priceDelta, 0)
    : 0;

  const quickAddDish = (dish: MenuItem) => {
    const cartKey = `${dish.id}::::`;
    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: Math.min(30, i.quantity + 1) } : i
        );
      }
      return [
        ...prev,
        {
          cartKey,
          dishId: dish.id,
          name: dish.name,
          unitPrice: dish.price,
          quantity: 1,
          selectedCustomizations: [],
          note: '',
          isVeg: dish.isVeg,
          preset: dish.preset,
        },
      ];
    });
    setOrderToast(`Added ${dish.name}!`);
    window.setTimeout(() => setOrderToast(null), 2000);
  };

  const handleAddToCart = () => {
    if (!selectedDish || !selectedDish.inStock) return;
    const customIds = selectedCustoms
      .map((c) => c.id)
      .sort()
      .join(',');
    const trimmedNote = note.trim();
    const cartKey = `${selectedDish.id}::${customIds}::${trimmedNote}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: Math.min(30, i.quantity + qty) } : i
        );
      }
      return [
        ...prev,
        {
          cartKey,
          dishId: selectedDish.id,
          name: selectedDish.name,
          unitPrice: selectedUnitPrice,
          quantity: qty,
          selectedCustomizations: selectedCustoms,
          note: trimmedNote,
          isVeg: selectedDish.isVeg,
          preset: selectedDish.preset,
        },
      ];
    });
    setSelectedDish(null);
    setOrderToast(`Added ${qty}× ${selectedDish.name} to cart`);
    window.setTimeout(() => setOrderToast(null), 2400);
  };

  const updateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handlePlaceOrder = () => {
    if (cart.length === 0) return;
    unlockAudio();
    void requestNotificationPermission();

    const placed = syncService.placeOrder({
      tableNumber,
      cartItems: cart,
      preferredPayment,
    });
    if (placed) {
      setCart([]);
      setCartOpen(false);
      setTrackerOpen(true);
      setOrderToast(`Round #${placed.roundNumber} sent to Cashier!`);
      window.setTimeout(() => setOrderToast(null), 3200);
    }
  };

  const handleWaiterRequest = (type: TableRequestType, label: string) => {
    syncService.addTableRequest(tableNumber, type);
    setWaiterOpen(false);
    setOrderToast(`Request sent: ${label}`);
    window.setTimeout(() => setOrderToast(null), 2600);
  };

  const handleSnooze = (orderId: string, seconds: number) => {
    stopReadyBuzzLoop();
    buzzingOrderIdRef.current = null;
    playSnoozeTick();
    syncService.snoozeOrder(orderId, seconds);
  };

  const handleAcknowledge = (orderId: string) => {
    stopReadyBuzzLoop();
    buzzingOrderIdRef.current = null;
    syncService.updateOrderStatus(orderId, 'ACKNOWLEDGED');
  };

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-4 pb-28 pt-4">
      {/* Table Header Bar */}
      <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-slate-950 tabular-nums">
                Table {tableNumber}
              </span>
              <span className="text-xs text-emerald-400 font-medium">3D Interactive Menu</span>
            </div>
            <h1 className="mt-1 text-xl font-bold text-white">{state.settings.name}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWaiterOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500 hover:text-slate-950 transition-colors cursor-pointer"
            >
              <Hand className="h-3.5 w-3.5" />
              {t.callWaiter}
            </button>

            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                vegOnly
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400 flex items-center justify-center">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              {t.vegOnly}
            </button>

            <button
              type="button"
              onClick={() => {
                unlockAudio();
                setKeepSoundActive((v) => !v);
              }}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                keepSoundActive
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
              title={keepSoundActive ? 'Ready-alert sound active' : 'Ready-alert sound muted'}
            >
              {keepSoundActive ? <Volume2 className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full rounded-xl border border-slate-800 bg-[#0C0F14] pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        {/* Category Chips */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Toast */}
      {orderToast && (
        <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-emerald-500/40 bg-emerald-950/95 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-2xl backdrop-blur-md">
          {orderToast}
        </div>
      )}

      {/* Active Order / Open Bill Status Banner */}
      {(activeTableOrders.length > 0 || openBill) && (
        <button
          type="button"
          onClick={() => setTrackerOpen(true)}
          className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-[#141922] to-emerald-500/10 p-3.5 text-left transition-colors hover:border-amber-400 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Receipt className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-200">
                {activeTableOrders.length} Active Round{activeTableOrders.length > 1 ? 's' : ''} ·{' '}
                {statusLabel(activeTableOrders[0].status)}
              </p>
              <p className="truncate text-xs text-slate-400">
                Tap to track kitchen progress & view open table bill
              </p>
            </div>
          </div>
          {openBill && (
            <span className="shrink-0 rounded-xl bg-black/40 border border-white/10 px-3 py-1.5 text-sm font-bold text-white tabular-nums">
              {formatINRShort(openBill.grandTotal)}
            </span>
          )}
        </button>
      )}

      {/* Paid Receipt Confirmation Banner + WhatsApp Button */}
      {activeTableOrders.length === 0 && latestPaidBill && (
        <div className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-200">
                Bill Paid — Thank you for dining with us!
              </p>
              <p className="text-xs text-emerald-300/80 tabular-nums">
                {latestPaidBill.invoiceNumber} · {latestPaidBill.paymentMethod} ·{' '}
                {formatINR(latestPaidBill.grandTotal)}
                {latestPaidBill.rrn ? ` · RRN ${latestPaidBill.rrn}` : ''}
              </p>
            </div>
          </div>
          <a
            href={buildWhatsAppBillUrl(latestPaidBill, state.settings)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp Bill
          </a>
        </div>
      )}

      {/* Menu Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredMenu.map((dish) => (
          <button
            key={dish.id}
            type="button"
            disabled={!dish.inStock}
            onClick={() => openDishModal(dish)}
            className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#141922] text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/50 ${
              !dish.inStock ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <div
              className="relative flex h-36 items-center justify-center overflow-hidden"
              style={{
                background: `radial-gradient(circle at 50% 35%, ${dish.gradientFrom}, ${dish.gradientTo})`,
              }}
            >
              <span className="text-6xl transition-transform duration-300 group-hover:scale-110 select-none drop-shadow-xl">
                {dish.emoji}
              </span>
              <span className="absolute top-2.5 right-2.5 rounded-full bg-black/60 backdrop-blur-md border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-300">
                3D VIEW
              </span>
              {dish.badgeText && (
                <span className="absolute top-2.5 left-2.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950">
                  {dish.badgeText}
                </span>
              )}
              {!dish.inStock && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                  <span className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white">
                    Sold Out
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-3.5 w-3.5 shrink-0 rounded-sm border flex items-center justify-center ${
                      dish.isVeg ? 'border-emerald-500' : 'border-rose-500'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        dish.isVeg ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                    />
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">{dish.category}</span>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Clock className="h-3 w-3" />
                  {dish.prepMinutes}m
                </div>
              </div>

              <h3 className="mt-2 text-base font-semibold text-white group-hover:text-amber-200 transition-colors">
                {dish.name}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs text-slate-400 leading-relaxed">
                {dish.shortDesc}
              </p>

              <div className="mt-auto flex items-center justify-between pt-3">
                <span className="text-base font-bold text-amber-400 tabular-nums">
                  {formatINRShort(dish.price)}
                </span>
                <div className="flex items-center gap-2">
                  {dish.spiceLevel > 0 && (
                    <span className="inline-flex items-center text-rose-400" title="Spice level">
                      {Array.from({ length: dish.spiceLevel }).map((_, i) => (
                        <Flame key={i} className="h-3 w-3" />
                      ))}
                    </span>
                  )}
                  <span className="rounded-lg bg-amber-500/15 border border-amber-500/35 px-2.5 py-1 text-xs font-semibold text-amber-300 group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
                    {t.inspectAndAdd}
                  </span>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Waiter Call Modal */}
      {waiterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border border-slate-800 bg-[#141922] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Table {tableNumber} Service</h2>
              <button
                type="button"
                onClick={() => setWaiterOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { type: 'WATER', label: 'Drinking Water', emoji: '💧' },
                  { type: 'CUTLERY', label: 'Tissue / Cutlery', emoji: '🍴' },
                  { type: 'CLEAN_TABLE', label: 'Clean Table', emoji: '✨' },
                  { type: 'BILL', label: 'Bring Final Bill', emoji: '🧾' },
                ] as const
              ).map((r) => (
                <button
                  key={r.type}
                  type="button"
                  onClick={() => handleWaiterRequest(r.type, r.label)}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-700 bg-[#0C0F14] p-4 text-xs font-bold text-slate-200 hover:border-sky-400 hover:text-sky-200 cursor-pointer"
                >
                  <span className="text-2xl">{r.emoji}</span>
                  <span>{r.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Snooze Countdown Bar */}
      {snoozedOrder && snoozedOrder.snoozedUntil && (
        <div className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl border border-amber-500/50 bg-[#19150d]/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlarmClock className="h-5 w-5 text-amber-400 animate-pulse" />
              <div>
                <p className="text-xs font-bold text-amber-200">
                  Alert snoozed — {formatCountdown(snoozedOrder.snoozedUntil - now)}
                </p>
                <p className="text-[11px] text-amber-100/70">
                  Round #{snoozedOrder.roundNumber} ready at counter
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleAcknowledge(snoozedOrder.id)}
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              {t.pickedUp}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800 bg-[#0C0F14]/95 px-4 pt-3 safe-bottom backdrop-blur-md">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="mx-auto flex w-full max-w-xl items-center justify-between rounded-2xl bg-amber-500 px-5 py-3.5 text-slate-950 shadow-xl hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="h-5 w-5" />
              <span className="text-sm font-bold tabular-nums">
                {cartCount} Item{cartCount > 1 ? 's' : ''} in Cart
              </span>
            </div>
            <span className="text-sm font-extrabold tabular-nums">
              {formatINRShort(cartTotals.grandTotal)} →
            </span>
          </button>
        </div>
      )}

      {/* 3D Dish Detail Modal */}
      {selectedDish && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-800 bg-[#141922] shadow-2xl">
            <div className="relative h-[300px] sm:h-[360px] w-full shrink-0 bg-[#0f1218]">
              <FoodViewer3D
                dish={selectedDish}
                activeCustomizationIds={selectedCustoms.map((c) => c.id)}
              />
              <button
                type="button"
                onClick={() => setSelectedDish(null)}
                className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 border border-white/15 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                aria-label="Close dish preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      {selectedDish.isVeg ? 'VEG' : 'NON-VEG'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {selectedDish.prepMinutes} mins · {selectedDish.calories ?? 'Freshly made'}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold text-white">{selectedDish.name}</h2>
                </div>
                <span className="text-xl font-bold text-amber-400 tabular-nums shrink-0">
                  {formatINRShort(selectedDish.price)}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {selectedDish.description}
              </p>

              {selectedDish.customizations.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Customize (Live 3D Preview)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedDish.customizations.map((opt) => {
                      const active = selectedCustoms.some((c) => c.id === opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleCustom(opt)}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                              : 'border-slate-800 bg-[#0C0F14] text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="tabular-nums text-slate-400">
                            {opt.priceDelta > 0 ? `+₹${opt.priceDelta}` : 'Free'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Kitchen Note (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. Make it extra crispy, serve sauce on the side"
                  className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#0C0F14] px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-slate-800 bg-[#0C0F14] p-4 safe-bottom flex items-center gap-3">
              <div className="flex items-center rounded-xl border border-slate-700 bg-[#141922]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-bold text-white tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(30, q + 1))}
                  className="p-2.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleAddToCart}
                className="flex-1 rounded-xl bg-amber-500 py-3 px-4 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors tabular-nums cursor-pointer"
              >
                {t.addToCart} · {formatINRShort(selectedUnitPrice * qty)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-800 bg-[#141922] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">Your Table {tableNumber} Order</h2>
                <p className="text-xs text-slate-400">
                  Pay after eating — choose your preferred method below
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.map((item) => (
                <div
                  key={item.cartKey}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#0C0F14] p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{item.name}</p>
                    {item.selectedCustomizations.length > 0 && (
                      <p className="text-[11px] text-amber-300/90 mt-0.5">
                        {item.selectedCustomizations.map((c) => c.label).join(', ')}
                      </p>
                    )}
                    {item.note && (
                      <p className="text-[11px] text-slate-400 italic mt-0.5">“{item.note}”</p>
                    )}
                    <p className="mt-1 text-xs font-semibold text-slate-300 tabular-nums">
                      {formatINRShort(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                  <div className="flex items-center rounded-lg border border-slate-700 bg-[#141922]">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.cartKey, -1)}
                      className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.cartKey, 1)}
                      className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Smart Combo & Upsell Nudges */}
              {upsellItems.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5 mb-2">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t.pairUpsells}
                  </h3>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {upsellItems.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => quickAddDish(u)}
                        className="shrink-0 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-left hover:bg-amber-500/20 cursor-pointer"
                      >
                        <span className="text-xl">{u.emoji}</span>
                        <div>
                          <p className="text-[11px] font-bold text-white leading-tight">{u.name.split(' ').slice(0, 2).join(' ')}</p>
                          <p className="text-[10px] font-semibold text-amber-300 tabular-nums">
                            + Add ₹{u.price}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  How will you pay after eating?
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'UPI', label: 'UPI QR', sub: 'Scan on bill', icon: Smartphone },
                      { id: 'CASH', label: 'Cash', sub: 'Printed bill', icon: Banknote },
                      { id: 'CARD', label: 'Card', sub: 'Auto EDC push', icon: CreditCard },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = preferredPayment === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPreferredPayment(m.id)}
                        className={`flex flex-col items-center rounded-xl border p-3 text-center transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                            : 'border-slate-800 bg-[#0C0F14] text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <Icon className="h-5 w-5 mb-1" />
                        <span className="text-xs font-bold">{m.label}</span>
                        <span className="text-[10px] opacity-75">{m.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0C0F14] p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(cartTotals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>CGST ({cartTotals.gstPercent / 2}%)</span>
                  <span className="tabular-nums">{formatINR(cartTotals.cgst)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>SGST ({cartTotals.gstPercent / 2}%)</span>
                  <span className="tabular-nums">{formatINR(cartTotals.sgst)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-white">
                  <span>Estimated Total</span>
                  <span className="tabular-nums text-amber-400">
                    {formatINR(cartTotals.grandTotal)}
                  </span>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepSoundActive}
                  onChange={(e) => setKeepSoundActive(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-500"
                />
                Keep ready-alert sound active when order is completed
              </label>
            </div>

            <div className="border-t border-slate-800 bg-[#0C0F14] p-4 safe-bottom">
              <button
                type="button"
                onClick={handlePlaceOrder}
                className="w-full rounded-xl bg-amber-500 py-3.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                {t.placeOrder} · Send to Cashier ({preferredPayment})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Order Tracker Drawer */}
      {trackerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-800 bg-[#141922] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">Table {tableNumber} Live Tracker</h2>
                <p className="text-xs text-slate-400">Updates automatically in real time</p>
              </div>
              <button
                type="button"
                onClick={() => setTrackerOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {tableOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-800 bg-[#0C0F14] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">
                      Round #{order.roundNumber} · {formatTime(order.createdAt)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        order.status === 'COMPLETED'
                          ? 'bg-emerald-500 text-slate-950'
                          : order.status === 'IN_PROCESS'
                            ? 'bg-amber-500/20 text-amber-300'
                            : order.status === 'PAID'
                              ? 'bg-slate-700 text-slate-200'
                              : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {statusLabel(order.status)}
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {order.items.map((item, idx) => (
                      <li key={`${order.id}-${idx}`} className="flex justify-between">
                        <span>
                          {item.quantity}× {item.name}
                        </span>
                        <span className="tabular-nums text-slate-400">
                          {formatINRShort(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-800 text-[11px] text-slate-400">
                    <span>Preferred: {order.preferredPayment}</span>
                    <span className="font-semibold text-white tabular-nums">
                      Subtotal {formatINRShort(order.subtotal)}
                    </span>
                  </div>
                </div>
              ))}

              {openBill && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-1 text-xs">
                  <div className="flex justify-between font-bold text-amber-200 text-sm">
                    <span>Combined Open Table Bill</span>
                    <span className="tabular-nums">{formatINR(openBill.grandTotal)}</span>
                  </div>
                  <p className="text-amber-100/75">
                    Includes {openBill.gstPercent}% GST (CGST {formatINR(openBill.cgst)} + SGST{' '}
                    {formatINR(openBill.sgst)}). Ask cashier to settle after eating.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Buzz & Snooze Ready Alert Modal */}
      {readyToBuzzOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-emerald-950/95 backdrop-blur-md p-5">
          <div className="w-full max-w-md rounded-3xl border-2 border-emerald-400 bg-[#0d1f18] p-6 text-center shadow-2xl animate-buzz-pulse">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950">
              <Bell className="h-9 w-9 animate-bounce" />
            </div>
            <span className="rounded-full bg-emerald-500/20 border border-emerald-400/50 px-3 py-1 text-xs font-bold text-emerald-300">
              {t.orderReady} · TABLE {tableNumber}
            </span>
            <h2 className="mt-3 text-2xl font-extrabold text-white">
              {t.collectAtCounter}!
            </h2>
            <p className="mt-1 text-sm text-emerald-200/85">
              Round #{readyToBuzzOrder.roundNumber} is hot and ready for pickup.
            </p>

            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-black/35 p-3 text-left text-xs text-slate-200 space-y-1">
              {readyToBuzzOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {item.quantity}× {item.name}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => handleAcknowledge(readyToBuzzOrder.id)}
                className="w-full rounded-xl bg-emerald-500 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                {t.pickedUp}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleSnooze(readyToBuzzOrder.id, state.settings.defaultSnoozeSeconds || 120)
                  }
                  className="rounded-xl border border-amber-400/60 bg-amber-500/15 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  {t.snooze} {Math.round((state.settings.defaultSnoozeSeconds || 120) / 60)} Min
                </button>
                <button
                  type="button"
                  onClick={() => handleSnooze(readyToBuzzOrder.id, 10)}
                  className="rounded-xl border border-slate-600 bg-slate-800/80 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  {t.snooze} 10s (Demo)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
