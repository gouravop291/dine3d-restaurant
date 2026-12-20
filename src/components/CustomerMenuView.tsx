import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlarmClock,
  Banknote,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  CreditCard,
  Dices,
  Flame,
  Gamepad2,
  Hand,
  Heart,
  MessageCircle,
  Mic,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  BRAND_ACCENT_HEX,
  DEFAULT_COMBOS,
  type AppState,
  type CustomizationOption,
  type DietaryTag,
  type Language,
  type MenuCategory,
  type MenuItem,
  type Order,
  type OrderType,
  type PaymentMethod,
  type SpicePreference,
  type TableRequestType,
} from '../types';
import { FoodViewer3D } from './FoodViewer3D';
import { OrderSuccessOverlay } from './OrderSuccessOverlay';
import { BurgerCatchGame } from './BurgerCatchGame';
import { SpinWheelModal } from './SpinWheelModal';
import { syncService } from '../services/syncService';
import {
  buildUpiUri,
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

interface SpeechRecognitionResultItem {
  transcript: string;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultItem>>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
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
      return 'Sent to Kitchen';
    case 'IN_PROCESS':
      return 'Cooking Now';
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
  const accentHex = BRAND_ACCENT_HEX[state.settings.brandAccent] ?? '#F59E0B';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | MenuCategory>('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [dietFilter, setDietFilter] = useState<DietaryTag | null>(null);
  const [orderType, setOrderType] = useState<OrderType>('DINE_IN');
  const [spicePref, setSpicePref] = useState<SpicePreference>('Medium');
  const [splitPeople, setSplitPeople] = useState(1);
  const [loyaltyBirthday, setLoyaltyBirthday] = useState('');
  const [reserveOpen, setReserveOpen] = useState(false);
  const [resName, setResName] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resSize, setResSize] = useState(2);
  const [resSlot, setResSlot] = useState('Tonight, 8:00 PM');
  const [resNote, setResNote] = useState('');
  const [matcherOpen, setMatcherOpen] = useState(false);
  const [matchSpice, setMatchSpice] = useState<'mild' | 'spicy'>('mild');
  const [matchBudget, setMatchBudget] = useState<number>(300);
  const [jukeboxOpen, setJukeboxOpen] = useState(false);
  const [newTrack, setNewTrack] = useState('');
  const [photoWallOpen, setPhotoWallOpen] = useState(false);
  const [photoDish, setPhotoDish] = useState('Classic Crunch Cheeseburger');
  const [photoCaption, setPhotoCaption] = useState('');

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [selectedCustoms, setSelectedCustoms] = useState<CustomizationOption[]>([]);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);

  const [guestName, setGuestName] = useState(() => {
    try {
      return window.localStorage.getItem('dine3d_guest_name') || 'Guest';
    } catch {
      return 'Guest';
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [wlName, setWlName] = useState('');
  const [wlPhone, setWlPhone] = useState('');
  const [wlSize, setWlSize] = useState(2);

  const [spinOpen, setSpinOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const [couponInput, setCouponInput] = useState('');
  const [loyaltyPhoneInput, setLoyaltyPhoneInput] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewDishId, setReviewDishId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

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

  const flashToast = (msg: string, ms = 2400) => {
    setOrderToast(msg);
    window.setTimeout(() => setOrderToast(null), ms);
  };

  const cart = useMemo(
    () => state.groupCarts[String(tableNumber)] ?? [],
    [state.groupCarts, tableNumber]
  );

  const kitchenQueueCount = useMemo(
    () => state.orders.filter((o) => o.status === 'IN_PROCESS' || o.status === 'NEW').length,
    [state.orders]
  );
  const queueDelayMins = Math.min(20, kitchenQueueCount * 3);

  const ratingMap = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const r of state.reviews) {
      const prev = map.get(r.dishId) ?? { sum: 0, count: 0 };
      prev.sum += r.rating;
      prev.count += 1;
      map.set(r.dishId, prev);
    }
    return map;
  }, [state.reviews]);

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
      if ((vegOnly || dietFilter === 'JAIN' || dietFilter === 'VEGAN') && !item.isVeg) return false;
      if (dietFilter === 'VEGAN' && (item.category === 'Desserts' || item.preset === 'shake' || item.preset === 'paneer')) return false;
      if (dietFilter === 'GF' && (item.preset === 'burger' || item.preset === 'pizza' || item.preset === 'momos')) return false;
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
  }, [state.menu, search, category, vegOnly, dietFilter]);

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartDishIds = useMemo(() => new Set(cart.map((c) => c.dishId)), [cart]);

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
        addedBy: c.addedBy,
      })),
    [cart]
  );
  const cartTotals = useMemo(
    () => calculateBillTotals(cartSnapshots, state.settings.gstPercent),
    [cartSnapshots, state.settings.gstPercent]
  );

  const handleGuestNameChange = (val: string) => {
    const next = val.slice(0, 18);
    setGuestName(next);
    try {
      window.localStorage.setItem('dine3d_guest_name', next);
    } catch {
      // Ignore
    }
  };

  const openDishModal = (dish: MenuItem) => {
    setSelectedDish(dish);
    setSelectedCustoms([]);
    setNote(dietFilter === 'JAIN' ? 'JAIN — No onion / garlic' : '');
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

  const quickAddDish = (dish: MenuItem, customNote = '') => {
    const who = guestName.trim() || 'Guest';
    const finalNote = customNote || (dietFilter === 'JAIN' ? 'JAIN — No onion / garlic' : '');
    const cartKey = `${dish.id}::::${finalNote}::${who}`;
    syncService.addToGroupCart(tableNumber, {
      cartKey,
      dishId: dish.id,
      name: dish.name,
      unitPrice: dish.price,
      quantity: 1,
      selectedCustomizations: [],
      note: finalNote,
      isVeg: dish.isVeg,
      preset: dish.preset,
      addedBy: who,
    });
    flashToast(`Added ${dish.name}${finalNote ? ` (${finalNote})` : ''}!`);
  };

  const handleAddToCart = () => {
    if (!selectedDish || !selectedDish.inStock) return;
    const who = guestName.trim() || 'Guest';
    const customIds = selectedCustoms
      .map((c) => c.id)
      .sort()
      .join(',');
    const trimmedNote = note.trim();
    const cartKey = `${selectedDish.id}::${customIds}::${trimmedNote}::${who}`;

    syncService.addToGroupCart(tableNumber, {
      cartKey,
      dishId: selectedDish.id,
      name: selectedDish.name,
      unitPrice: selectedUnitPrice,
      quantity: qty,
      selectedCustomizations: selectedCustoms,
      note: trimmedNote,
      spicePreference: spicePref,
      isVeg: selectedDish.isVeg,
      preset: selectedDish.preset,
      addedBy: who,
    });
    setSelectedDish(null);
    flashToast(`Added ${qty}× ${selectedDish.name} to Table ${tableNumber} Cart`);
  };

  const handleVoiceOrder = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      flashToast('Voice ordering requires Chrome / Safari mic support.', 3000);
      return;
    }

    try {
      const recognition = new Rec();
      recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setListening(true);

      recognition.onresult = (event) => {
        const spoken = (event.results[0]?.[0]?.transcript ?? '').toLowerCase();
        const noOnion =
          spoken.includes('bina pyaaz') ||
          spoken.includes('no onion') ||
          spoken.includes('jain');
        const matched = state.menu.find(
          (m) =>
            m.inStock &&
            m.name
              .toLowerCase()
              .split(' ')
              .some((word) => word.length > 3 && spoken.includes(word))
        );
        if (matched) {
          quickAddDish(matched, noOnion ? 'JAIN — No onion / bina pyaaz' : '');
        } else {
          flashToast(`Heard "${spoken}" — try saying Burger, Pizza, Fries, or Momos.`, 3200);
        }
      };
      recognition.onerror = () => {
        setListening(false);
        flashToast('Mic could not hear clearly. Try again.');
      };
      recognition.onend = () => setListening(false);
      recognition.start();
    } catch {
      setListening(false);
      flashToast('Voice ordering unavailable in this browser.');
    }
  };

  const handlePlaceOrder = () => {
    if (cart.length === 0) return;
    unlockAudio();
    void requestNotificationPermission();

    const placed = syncService.placeOrder({
      tableNumber,
      cartItems: cart,
      preferredPayment,
      orderType,
    });
    if (placed) {
      setCartOpen(false);
      setPlacedOrder(placed);
    }
  };

  const handleRequestFinalBill = () => {
    syncService.requestBillForTable(tableNumber);
    flashToast('Final bill sent to Cashier! Please settle at desk or wait for QR.', 3200);
  };

  const handleWaiterRequest = (type: TableRequestType, label: string) => {
    syncService.addTableRequest(tableNumber, type);
    setWaiterOpen(false);
    flashToast(
      type === 'BILL'
        ? 'Final bill sent to Cashier!'
        : `Request sent: ${label}`,
      2600
    );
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

  const baseBillTotal = openBill ? openBill.grandTotal - (openBill.tipAmount ?? 0) : 0;

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-4 pb-28 pt-4">
      {/* Live Owner Announcement Ticker */}
      {state.settings.announcementBanner && (
        <div className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-center text-xs font-bold text-amber-200">
          📢 {state.settings.announcementBanner}
        </div>
      )}

      {/* Table Header & Quick Actions */}
      <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold text-slate-950 tabular-nums"
                style={{ backgroundColor: accentHex }}
              >
                {orderType === 'TAKEAWAY' ? 'Takeaway / Pickup' : `Table ${tableNumber}`}
              </span>
              <div className="inline-flex rounded-full border border-slate-700 bg-[#0C0F14] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setOrderType('DINE_IN')}
                  className={`rounded-full px-2 py-0.5 cursor-pointer ${
                    orderType === 'DINE_IN' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {t.dineIn}
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('TAKEAWAY')}
                  className={`rounded-full px-2 py-0.5 cursor-pointer ${
                    orderType === 'TAKEAWAY' ? 'bg-sky-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {t.takeaway}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setReserveOpen(true)}
                className="rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-300 cursor-pointer"
              >
                {t.reserveTable}
              </button>
              <button
                type="button"
                onClick={() => setMatcherOpen(true)}
                className="rounded-full border border-fuchsia-500/40 bg-fuchsia-500/15 px-2.5 py-0.5 text-[10px] font-bold text-fuchsia-300 cursor-pointer"
              >
                ✨ Match Dish
              </button>
              <button
                type="button"
                onClick={() => setJukeboxOpen(true)}
                className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 cursor-pointer"
              >
                🎵 Jukebox
              </button>
              <button
                type="button"
                onClick={() => setPhotoWallOpen(true)}
                className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 cursor-pointer"
              >
                📸 Wall ({state.photoReviews.length})
              </button>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                <Users className="h-3 w-3" />
                Live Group Cart
              </span>
              {state.settings.happyHourEnabled && (
                <span className="rounded-full bg-fuchsia-500/20 border border-fuchsia-500/40 px-2 py-0.5 text-[10px] font-bold text-fuchsia-300">
                  HAPPY HOUR -{state.settings.happyHourDiscountPercent}%
                </span>
              )}
              {kitchenQueueCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300 tabular-nums">
                  <Clock className="h-3 w-3" />
                  +{queueDelayMins}m queue
                </span>
              )}
            </div>
            <h1 className="mt-1 text-xl font-bold text-white">{state.settings.name}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleVoiceOrder}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                listening
                  ? 'border-rose-500 bg-rose-500 text-white animate-pulse'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
              }`}
              title="Say e.g. 'Paneer tikka bina pyaaz'"
            >
              <Mic className="h-3.5 w-3.5" />
              {listening ? 'Listening...' : 'Voice'}
            </button>

            <button
              type="button"
              onClick={() => setSpinOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
            >
              <Dices className="h-3.5 w-3.5" />
              Spin
            </button>

            <button
              type="button"
              onClick={() => setGameOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-violet-500/40 bg-violet-500/15 px-2.5 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-500/25 cursor-pointer"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Play
            </button>

            <button
              type="button"
              onClick={() => setWaitlistOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-teal-500/40 bg-teal-500/15 px-2.5 py-2 text-xs font-semibold text-teal-300 hover:bg-teal-500/25 cursor-pointer"
            >
              Waitlist
            </button>

            <button
              type="button"
              onClick={() => setWaiterOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500 hover:text-slate-950 transition-colors cursor-pointer"
            >
              <Hand className="h-3.5 w-3.5" />
              {t.callWaiter}
            </button>

            <button
              type="button"
              onClick={() => {
                unlockAudio();
                setKeepSoundActive((v) => !v);
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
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

        {/* Search + Guest Name */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-slate-800 bg-[#0C0F14] pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={guestName}
            onChange={(e) => handleGuestNameChange(e.target.value)}
            placeholder="Your name (for group cart)"
            className="w-full rounded-xl border border-slate-800 bg-[#0C0F14] px-3 py-2.5 text-xs font-semibold text-sky-200 placeholder:text-slate-500 focus:border-sky-500/60 focus:outline-none"
          />
        </div>

        {/* Category + Dietary Chips (Veg / Jain / Vegan / GF) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  category === cat
                    ? 'text-slate-950'
                    : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-600'
                }`}
                style={category === cat ? { backgroundColor: accentHex } : undefined}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                vegOnly
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {t.vegOnly}
            </button>
            {(['JAIN', 'VEGAN', 'GF'] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setDietFilter((cur) => (cur === tag ? null : tag))}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  dietFilter === tag
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {tag === 'GF' ? 'Gluten-Free' : tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toast */}
      {orderToast && (
        <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-emerald-500/40 bg-emerald-950/95 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-2xl backdrop-blur-md">
          {orderToast}
        </div>
      )}

      {/* Active Order / Ready-for-Bill Banner */}
      {(activeTableOrders.length > 0 || openBill) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-[#141922] to-emerald-500/10 p-3.5">
          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Receipt className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-200">
                {activeTableOrders.length} Active Round{activeTableOrders.length > 1 ? 's' : ''} ·{' '}
                {statusLabel(activeTableOrders[0].status)}
              </p>
              <p className="truncate text-xs text-slate-400">
                {openBill?.billRequested
                  ? 'Bill sent to Cashier — ready for payment ✓'
                  : 'Still dining — tap Ready for Bill when finished'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {openBill && !openBill.billRequested && (
              <button
                type="button"
                onClick={handleRequestFinalBill}
                className="rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-rose-400 cursor-pointer"
              >
                Ready for Bill 🧾
              </button>
            )}
            {openBill && (
              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                className="rounded-xl bg-black/40 border border-white/10 px-3 py-1.5 text-sm font-bold text-white tabular-nums cursor-pointer"
              >
                {formatINRShort(openBill.grandTotal)}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Paid Receipt Confirmation Banner + Rate Dishes + WhatsApp */}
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
                {latestPaidBill.loyaltyPhone
                  ? ` · +${Math.floor(latestPaidBill.grandTotal / 100) * 5} loyalty pts`
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setReviewDishId(latestPaidBill.items[0]?.dishId ?? state.menu[0]?.id ?? '');
                setReviewOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <Star className="h-3.5 w-3.5" />
              Rate Food
            </button>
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
        </div>
      )}

      {/* Menu Grid */}
{/* Chef's Value Combos */}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {DEFAULT_COMBOS.map((combo) => (
          <button
            key={combo.id}
            type="button"
            onClick={() => {
              let added = 0;
              for (const did of combo.dishIds) {
                const d = state.menu.find((m) => m.id === did && m.inStock);
                if (d) {
                  quickAddDish(d, `Combo: ${combo.title}`);
                  added += 1;
                }
              }
              if (added > 0) flashToast(`Added ${combo.title} (${added} items)!`);
            }}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
          >
            <span>{combo.emoji}</span>
            {combo.title}
            <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] text-emerald-300">
              SAVE ₹{combo.discountAmount}
            </span>
          </button>
        ))}
      </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredMenu.map((dish) => {
          const estPrep = dish.prepMinutes + queueDelayMins;
          const rInfo = ratingMap.get(dish.id);
          const avgRating = rInfo ? (rInfo.sum / rInfo.count).toFixed(1) : null;
          return (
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
                  <span
                    className="absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-slate-950"
                    style={{ backgroundColor: accentHex }}
                  >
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
                    {avgRating && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        ★ {avgRating}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {estPrep}m
                  </div>
                </div>

                <h3 className="mt-2 text-base font-semibold text-white group-hover:text-amber-200 transition-colors">
                  {dish.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-400 leading-relaxed">
                  {dish.shortDesc}
                </p>

                <div className="mt-auto flex items-center justify-between pt-3">
                  <span className="text-base font-bold tabular-nums" style={{ color: accentHex }}>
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
          );
        })}
      </div>

      {/* Instamart-Style Order Success Overlay */}
      {/* Reserve Table & Pre-Order Modal */}
      {reserveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border border-indigo-500/40 bg-[#141922] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <strong className="text-sm text-white">Reserve Table &amp; Pre-Order</strong>
              <button
                type="button"
                onClick={() => setReserveOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder="Your Name"
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={resPhone}
                onChange={(e) => setResPhone(e.target.value)}
                placeholder="Mobile Number"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={resSize}
                onChange={(e) => setResSize(Number(e.target.value))}
                placeholder="Guests"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              value={resSlot}
              onChange={(e) => setResSlot(e.target.value)}
              placeholder="Date & Time Slot"
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
            />
            <input
              value={resNote}
              onChange={(e) => setResNote(e.target.value)}
              placeholder="Optional pre-order note (e.g. 2 Paneer Tikka)"
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!resName.trim()) return;
                syncService.addReservation({
                  name: resName,
                  phone: resPhone,
                  partySize: resSize,
                  slotLabel: resSlot,
                  preOrderNote: resNote,
                });
                setReserveOpen(false);
                setResName('');
                setResPhone('');
                setResNote('');
                flashToast('Table reservation sent to Cashier desk!');
              }}
              className="w-full rounded-xl bg-indigo-500 py-2.5 text-xs font-extrabold text-white cursor-pointer"
            >
              Confirm Reservation Request
            </button>
          </div>
        </div>
      )}

      {/* AI Dish Matcher Modal */}
      {matcherOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border border-fuchsia-500/40 bg-[#141922] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-sm text-white">✨ What Should I Eat?</strong>
              <button type="button" onClick={() => setMatcherOpen(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex gap-2">
              {(['mild', 'spicy'] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setMatchSpice(sp)}
                  className={`flex-1 rounded-xl py-2 font-bold border cursor-pointer ${
                    matchSpice === sp ? 'border-fuchsia-500 bg-fuchsia-500 text-white' : 'border-slate-700 bg-[#0C0F14] text-slate-300'
                  }`}
                >
                  {sp === 'mild' ? 'Mild / Cheesy' : 'Spicy & Bold'}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              {[250, 350, 500].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setMatchBudget(b)}
                  className={`flex-1 rounded-xl py-2 font-bold border cursor-pointer ${
                    matchBudget === b ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-700 bg-[#0C0F14] text-slate-300'
                  }`}
                >
                  ≤ ₹{b}
                </button>
              ))}
            </div>
            {(() => {
              const best =
                state.menu.find(
                  (m) =>
                    m.inStock &&
                    m.price <= matchBudget &&
                    (matchSpice === 'spicy' ? m.spiceLevel >= 2 : m.spiceLevel <= 1)
                ) ?? state.menu.find((m) => m.inStock);
              if (!best) return null;
              return (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/30 p-3 text-center space-y-2">
                  <p className="text-3xl">{best.emoji}</p>
                  <p className="text-sm font-extrabold text-white">{best.name}</p>
                  <p className="text-amber-300 font-bold">{formatINRShort(best.price)} · ~{best.prepMinutes}m</p>
                  <button
                    type="button"
                    onClick={() => {
                      setMatcherOpen(false);
                      openDishModal(best);
                    }}
                    className="w-full rounded-xl bg-emerald-500 py-2 font-extrabold text-slate-950 cursor-pointer"
                  >
                    Open in 3D →
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Table Song / Vibe Jukebox Modal */}
      {jukeboxOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border border-emerald-500/40 bg-[#141922] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-sm text-white">🎵 Café Vibe Jukebox</strong>
              <button type="button" onClick={() => setJukeboxOpen(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {state.jukebox.map((trk) => (
                <div key={trk.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0C0F14] px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">{trk.title}</p>
                    <p className="text-[10px] text-emerald-300">
                      {trk.status === 'PLAYING' ? '▶ Now Playing' : `${trk.votes} votes`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => syncService.voteJukebox(trk.id)}
                    className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300 cursor-pointer"
                  >
                    👍 Vote
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newTrack}
                onChange={(e) => setNewTrack(e.target.value)}
                placeholder="Suggest a song / mood"
                className="flex-1 rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={() => {
                  syncService.addJukeboxTrack(newTrack);
                  setNewTrack('');
                }}
                className="rounded-xl bg-emerald-500 px-3 py-2 font-bold text-slate-950 cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Feedback Wall Modal */}
      {photoWallOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-3xl border border-amber-500/40 bg-[#141922] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-sm text-white">📸 Happy Guests Photo Wall</strong>
              <button type="button" onClick={() => setPhotoWallOpen(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0C0F14] p-3">
              <select
                value={photoDish}
                onChange={(e) => setPhotoDish(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#141922] px-2.5 py-1.5 text-white"
              >
                {state.menu.map((m) => (
                  <option key={m.id} value={m.name}>{m.name}</option>
                ))}
              </select>
              <input
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="Write a quick caption..."
                className="w-full rounded-lg border border-slate-700 bg-[#141922] px-2.5 py-1.5 text-white"
              />
              <label className="block w-full rounded-xl bg-amber-500 py-2 text-center font-bold text-slate-950 cursor-pointer">
                Upload Dish Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        syncService.addPhotoReview(tableNumber, photoDish, photoCaption, reader.result);
                        setPhotoCaption('');
                        flashToast('Photo posted to Happy Guests Wall!');
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2">
              {state.photoReviews.length === 0 ? (
                <p className="col-span-2 text-center text-slate-500 py-4">Be the first to share a dish photo!</p>
              ) : (
                state.photoReviews.map((pr) => (
                  <div key={pr.id} className="overflow-hidden rounded-xl border border-slate-800 bg-[#0C0F14]">
                    <img src={pr.imageDataUrl} alt={pr.dishName} className="h-24 w-full object-cover" />
                    <div className="p-2">
                      <p className="font-bold text-white truncate">{pr.dishName}</p>
                      {pr.caption && <p className="text-[10px] text-slate-400 truncate">{pr.caption}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {placedOrder && (
        <OrderSuccessOverlay
          order={placedOrder}
          estimatedMinutes={12 + queueDelayMins}
          onTrack={() => {
            setPlacedOrder(null);
            setTrackerOpen(true);
          }}
          onPlayGame={() => {
            setPlacedOrder(null);
            setGameOpen(true);
          }}
        />
      )}

      {/* Chef's Spin Wheel */}
      {spinOpen && (
        <SpinWheelModal
          menu={state.menu}
          onPickDish={(dish) => {
            setSpinOpen(false);
            openDishModal(dish);
          }}
          onUnlockReward={(code) => {
            syncService.unlockGameReward(tableNumber, code);
            flashToast(`Lucky spin! 5% OFF unlocked with code ${code}!`, 3500);
          }}
          onClose={() => setSpinOpen(false)}
        />
      )}

      {/* Burger Catch Game */}
      {gameOpen && (
        <BurgerCatchGame
          onClose={() => setGameOpen(false)}
          onUnlockReward={(code) => {
            syncService.unlockGameReward(tableNumber, code);
            flashToast(`Target hit! 5% OFF unlocked with code ${code}!`, 3500);
          }}
        />
      )}

      {/* Walk-In Waitlist Modal */}
      {waitlistOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!wlName.trim()) return;
              syncService.addWaitlistEntry(wlName, wlPhone, wlSize);
              setWlName('');
              setWlPhone('');
              setWaitlistOpen(false);
              flashToast('Added to live waitlist! We will buzz you when a table opens.');
            }}
            className="w-full max-w-sm rounded-3xl border border-teal-500/40 bg-[#141922] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Join Walk-In Waitlist</h2>
              <button
                type="button"
                onClick={() => setWaitlistOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              required
              value={wlName}
              onChange={(e) => setWlName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-xs text-white"
            />
            <input
              value={wlPhone}
              onChange={(e) => setWlPhone(e.target.value)}
              placeholder="Mobile number (10 digits)"
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-xs text-white"
            />
            <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-slate-300">
              <span>Party Size</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWlSize((s) => Math.max(1, s - 1))}
                  className="rounded bg-slate-800 px-2 py-0.5 cursor-pointer"
                >
                  −
                </button>
                <span className="font-bold text-white tabular-nums">{wlSize}</span>
                <button
                  type="button"
                  onClick={() => setWlSize((s) => Math.min(20, s + 1))}
                  className="rounded bg-slate-800 px-2 py-0.5 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-500 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              Join Live Queue
            </button>
          </form>
        </div>
      )}

      {/* Dish Rating Modal */}
      {reviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const dish = state.menu.find((m) => m.id === reviewDishId) ?? state.menu[0];
              if (!dish) return;
              syncService.addDishReview({
                dishId: dish.id,
                dishName: dish.name,
                tableNumber,
                rating: reviewRating,
                comment: reviewComment.trim(),
              });
              setReviewComment('');
              setReviewOpen(false);
              flashToast('Thanks for rating our food! ⭐');
            }}
            className="w-full max-w-sm rounded-3xl border border-amber-500/40 bg-[#141922] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Rate Your Meal</h2>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <select
              value={reviewDishId}
              onChange={(e) => setReviewDishId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
            >
              {state.menu.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.emoji} {m.name}
                </option>
              ))}
            </select>
            <div className="flex justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className={`text-2xl cursor-pointer ${
                    star <= reviewRating ? 'text-amber-400' : 'text-slate-600'
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
            <input
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Quick feedback (optional)"
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              Submit Rating
            </button>
          </form>
        </div>
      )}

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

      {/* Snooze Countdown Bar */}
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
            className="mx-auto flex w-full max-w-xl items-center justify-between rounded-2xl px-5 py-3.5 text-slate-950 shadow-xl transition-opacity hover:opacity-95 cursor-pointer"
            style={{ backgroundColor: accentHex }}
          >
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="h-5 w-5" />
              <span className="text-sm font-bold tabular-nums">
                {cartCount} Item{cartCount > 1 ? 's' : ''} · Table {tableNumber} Group Cart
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
                      ~{selectedDish.prepMinutes + queueDelayMins} mins ·{' '}
                      {selectedDish.calories ?? 'Freshly made'}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold text-white">{selectedDish.name}</h2>
                </div>
                <span
                  className="text-xl font-bold tabular-nums shrink-0"
                  style={{ color: accentHex }}
                >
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
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-400 mr-1">Spice:</span>
                  {(['Mild', 'Medium', 'Spicy', 'Extra Spicy'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpicePref(sp)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold border cursor-pointer ${
                        spicePref === sp
                          ? 'border-rose-500 bg-rose-500 text-white'
                          : 'border-slate-700 bg-[#0C0F14] text-slate-300'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. JAIN / Bina pyaaz, extra crispy"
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
                className="flex-1 rounded-xl py-3 px-4 text-sm font-bold text-slate-950 transition-opacity hover:opacity-95 tabular-nums cursor-pointer"
                style={{ backgroundColor: accentHex }}
              >
                {t.addToCart} · {formatINRShort(selectedUnitPrice * qty)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Group Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-800 bg-[#141922] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  Table {tableNumber} Group Cart
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    Synced Live
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  Order goes to Kitchen now · Bill only goes to Cashier when you&apos;re done eating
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold text-white">{item.name}</p>
                      {item.addedBy && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                          {item.addedBy}
                        </span>
                      )}
                    </div>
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
                      onClick={() => syncService.updateGroupCartQty(tableNumber, item.cartKey, -1)}
                      className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => syncService.updateGroupCartQty(tableNumber, item.cartKey, 1)}
                      className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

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
                          <p className="text-[11px] font-bold text-white leading-tight">
                            {u.name.split(' ').slice(0, 2).join(' ')}
                          </p>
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
                  Preferred payment when done eating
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
                  <span>GST ({cartTotals.gstPercent}%)</span>
                  <span className="tabular-nums">
                    {formatINR(cartTotals.cgst + cartTotals.sgst)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-white">
                  <span>Estimated Total</span>
                  <span className="tabular-nums" style={{ color: accentHex }}>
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
                className="w-full rounded-xl py-3.5 text-sm font-bold text-slate-950 transition-opacity hover:opacity-95 cursor-pointer"
                style={{ backgroundColor: accentHex }}
              >
                {t.placeOrder} · Send to Kitchen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Order Tracker + Coupon + Loyalty + Tip Jar + Ready for Bill */}
      {trackerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-800 bg-[#141922] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">Table {tableNumber} Live Tracker</h2>
                <p className="text-xs text-slate-400">
                  Order more rounds anytime, then tap Ready for Bill when done
                </p>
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
                          {item.addedBy && (
                            <span className="ml-1 text-[10px] text-sky-300">({item.addedBy})</span>
                          )}
                        </span>
                        <span className="tabular-nums text-slate-400">
                          {formatINRShort(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              {openBill && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-xs">
                  <div className="flex justify-between font-bold text-amber-200 text-sm">
                    <span>Running Table Bill</span>
                    <span className="tabular-nums">{formatINR(openBill.grandTotal)}</span>
                  </div>
                  {(openBill.discountAmount ?? 0) > 0 && (
                    <p className="text-emerald-300 font-semibold">
                      Saved ₹{openBill.discountAmount}
                      {openBill.couponCode ? ` (${openBill.couponCode})` : ''}
                    </p>
                  )}

                  {/* Coupon Code */}
                  <div className="flex gap-1.5">
                    <input
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon (WELCOME10 / FLAT50)"
                      className="flex-1 rounded-lg border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-xs text-white uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const res = syncService.applyCouponToBill(openBill.id, couponInput);
                        flashToast(res.msg);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      <Tag className="h-3 w-3" />
                      Apply
                    </button>
                  </div>

                  {/* Loyalty Points Wallet */}
                  <div className="flex gap-1.5">
                    <input
                      value={loyaltyPhoneInput}
                      onChange={(e) => setLoyaltyPhoneInput(e.target.value)}
                      placeholder="10-digit mobile for loyalty pts"
                      className="flex-1 rounded-lg border border-slate-700 bg-[#0C0F14] px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const res = syncService.redeemLoyaltyOnBill(openBill.id, loyaltyPhoneInput, loyaltyBirthday || undefined);
                        flashToast(res.msg);
                      }}
                      className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      Points
                    </button>
                  </div>

                  {/* Tip Jar */}
                  <div className="rounded-xl border border-emerald-500/30 bg-[#0C0F14]/80 p-3 space-y-2">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                      <Heart className="h-3.5 w-3.5 fill-emerald-400 text-emerald-400" />
                      Tip Jar — Appreciate the kitchen &amp; staff
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { label: '₹0', amount: 0 },
                        { label: '₹20', amount: 20 },
                        { label: '₹50', amount: 50 },
                        { label: '₹100', amount: 100 },
                        { label: '5%', amount: Math.round(baseBillTotal * 0.05) },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => syncService.setBillTip(openBill.id, opt.amount)}
                          className={`rounded-lg py-1.5 text-[11px] font-bold tabular-nums cursor-pointer ${
                            (openBill.tipAmount ?? 0) === opt.amount
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {openBill.billRequested ? (
                    <div className="rounded-xl bg-emerald-500/20 border border-emerald-500/40 p-3 text-center text-xs font-bold text-emerald-200">
                      ✓ Final Bill sent to Cashier — Ready for Payment!
                    </div>
                  ) : (
                    <>
                    <div className="rounded-xl border border-slate-700/80 bg-[#0C0F14] p-3 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-white">{t.splitBill}</span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setSplitPeople(n)}
                              className={`h-6 w-6 rounded-full text-[10px] font-bold cursor-pointer ${
                                splitPeople === n
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>
                      {splitPeople > 1 && (
                        <p className="text-[11px] font-semibold text-amber-300">
                          Each person pays: {formatINR(openBill.grandTotal / splitPeople)} (÷{splitPeople})
                        </p>
                      )}
                      <div className="flex items-center gap-3 pt-1">
                        <div className="rounded-lg bg-white p-1.5 shrink-0">
                          <QRCodeSVG
                            value={buildUpiUri({
                              settings: state.settings,
                              tableNumber,
                              billId: openBill.id,
                              amount: Number((openBill.grandTotal / Math.max(1, splitPeople)).toFixed(2)),
                            })}
                            size={68}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <p className="text-[11px] text-slate-300">
                            Scan UPI QR or tap to pay{' '}
                            <strong className="text-white">
                              {formatINRShort(openBill.grandTotal / Math.max(1, splitPeople))}
                            </strong>
                          </p>
                          <a
                            href={buildUpiUri({
                              settings: state.settings,
                              tableNumber,
                              billId: openBill.id,
                              amount: Number((openBill.grandTotal / Math.max(1, splitPeople)).toFixed(2)),
                            })}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-bold text-slate-950"
                          >
                            Pay via UPI App
                          </a>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
                        <input
                          type="date"
                          value={loyaltyBirthday}
                          onChange={(e) => setLoyaltyBirthday(e.target.value)}
                          className="rounded-lg border border-slate-700 bg-[#141922] px-2 py-1 text-[10px] text-slate-200"
                          title="Birthday for offers"
                        />
                        <span className="text-[10px] text-slate-400">Add birthday for free offer</span>
                        {(() => {
                          const clean = loyaltyPhoneInput.replace(/\D/g, '').slice(-10);
                          const lastPaid = clean.length === 10
                            ? state.bills.find((b) => b.status === 'PAID' && b.loyaltyPhone === clean)
                            : undefined;
                          if (!lastPaid) return null;
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                for (const it of lastPaid.items) {
                                  const d = state.menu.find((m) => m.id === it.dishId && m.inStock);
                                  if (d) quickAddDish(d, 'Reorder Last Visit');
                                }
                                flashToast('Reordered items from your last visit!');
                              }}
                              className="ml-auto rounded-lg bg-sky-500/20 px-2.5 py-1 text-[10px] font-bold text-sky-300 cursor-pointer"
                            >
                              {t.reorderLast}
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRequestFinalBill}
                      className="w-full rounded-xl bg-rose-500 py-3 text-xs font-extrabold text-white hover:bg-rose-400 cursor-pointer"
                    >
                      Done Eating? Send Final Bill to Cashier →
                    </button>
                    </>
                  )}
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
            <h2 className="mt-3 text-2xl font-extrabold text-white">{t.collectAtCounter}!</h2>
            <p className="mt-1 text-sm text-emerald-200/85">
              Round #{readyToBuzzOrder.roundNumber} is hot and ready for pickup.
            </p>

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
