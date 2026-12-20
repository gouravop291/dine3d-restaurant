import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  BarChart3,
  Boxes,
  Building2,
  Download,
  Lock,
  MessageCircle,
  Palette,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Save,
  Settings,
  Star,
  Tag,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import {
  BRAND_ACCENT_HEX,
  type AppState,
  type BrandAccent,
  type DishPreset,
  type MenuCategory,
  type MenuItem,
} from '../types';
import { DISH_PRESET_OPTIONS } from '../three3d/dishes';
import { syncService } from '../services/syncService';
import {
  buildZReportText,
  exportBillsToCsv,
  formatINR,
  formatINRShort,
  generateId,
  hashPin,
  verifyPin,
} from '../utils/format';

interface AdminViewProps {
  state: AppState;
}

const CATEGORIES: MenuCategory[] = ['Starters', 'Mains', 'Fast Food', 'Drinks', 'Desserts'];
const ACCENT_OPTIONS: { id: BrandAccent; label: string }[] = [
  { id: 'amber', label: 'Amber' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'rose', label: 'Rose' },
  { id: 'sky', label: 'Sky' },
  { id: 'violet', label: 'Violet' },
];

export function AdminView({ state }: AdminViewProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<'analytics' | 'inventory' | 'crm' | 'coupons' | 'settings' | 'menu' | 'qr'>('analytics');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [name, setName] = useState(state.settings.name);
  const [tagline, setTagline] = useState(state.settings.tagline);
  const [address, setAddress] = useState(state.settings.address);
  const [gstin, setGstin] = useState(state.settings.gstin);
  const [gstPercent, setGstPercent] = useState(String(state.settings.gstPercent));
  const [merchantUpiId, setMerchantUpiId] = useState(state.settings.merchantUpiId);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(state.settings.googleReviewUrl);
  const [defaultSnoozeSeconds, setDefaultSnoozeSeconds] = useState(
    String(state.settings.defaultSnoozeSeconds)
  );
  const [tableCount, setTableCount] = useState(String(state.settings.tableCount));
  const [soundEnabled, setSoundEnabled] = useState(state.settings.soundEnabled);
  const [newPin, setNewPin] = useState('');
  const [newCashierPin, setNewCashierPin] = useState('');
  const [newKitchenPin, setNewKitchenPin] = useState('');

  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCity, setNewBranchCity] = useState('Indore');
  const [newBranchAddress, setNewBranchAddress] = useState('');

  const [cpnCode, setCpnCode] = useState('');
  const [cpnType, setCpnType] = useState<'PERCENT' | 'FLAT'>('PERCENT');
  const [cpnValue, setCpnValue] = useState('10');
  const [cpnMin, setCpnMin] = useState('0');
  const [bannerText, setBannerText] = useState(state.settings.announcementBanner ?? '');
  const [wifiName, setWifiName] = useState(state.settings.wifiName ?? 'SaffronEmber-Guest');
  const [wifiPass, setWifiPass] = useState(state.settings.wifiPassword ?? '');
  const [gcCode, setGcCode] = useState('');
  const [gcVal, setGcVal] = useState('500');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishPrice, setDishPrice] = useState('249');
  const [dishCategory, setDishCategory] = useState<MenuCategory>('Mains');
  const [dishPreset, setDishPreset] = useState<DishPreset>('burger');
  const [dishIsVeg, setDishIsVeg] = useState(true);
  const [dishModelUrl, setDishModelUrl] = useState('');

  const analytics = useMemo(() => {
    const paid = state.bills.filter((b) => b.status === 'PAID');
    const revenue = paid.reduce((acc, b) => acc + b.grandTotal, 0);
    const tips = paid.reduce((acc, b) => acc + (b.tipAmount ?? 0), 0);
    const avgBill = paid.length > 0 ? revenue / paid.length : 0;
    const byDish = new Map<string, { name: string; qty: number; rev: number }>();
    const byPay = { UPI: 0, CASH: 0, CARD: 0 };

    for (const b of paid) {
      byPay[b.paymentMethod] += b.grandTotal;
      for (const item of b.items) {
        const prev = byDish.get(item.dishId) ?? { name: item.name, qty: 0, rev: 0 };
        prev.qty += item.quantity;
        prev.rev += item.lineTotal;
        byDish.set(item.dishId, prev);
      }
    }
    const topDishes = Array.from(byDish.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
    const maxQty = Math.max(1, ...topDishes.map((d) => d.qty));
    const hourBuckets = Array.from({ length: 24 }, () => 0);
    for (const o of state.orders) {
      const h = new Date(o.createdAt).getHours();
      hourBuckets[h] += 1;
    }
    const maxHour = Math.max(1, ...hourBuckets);
    const diningDurations = paid
      .filter((b) => b.paidAt && b.paidAt > b.createdAt)
      .map((b) => ((b.paidAt as number) - b.createdAt) / 60000);
    const avgDiningMins =
      diningDurations.length > 0
        ? Math.round(diningDurations.reduce((a, b) => a + b, 0) / diningDurations.length)
        : 0;
    const prepTimes = state.orders
      .filter((o) => o.completedAt && o.startedAt && o.completedAt > o.startedAt)
      .map((o) => ((o.completedAt as number) - (o.startedAt as number)) / 60000);
    const avgPrepMins =
      prepTimes.length > 0
        ? Math.round(prepTimes.reduce((a, b) => a + b, 0) / prepTimes.length)
        : 0;
    return {
      revenue,
      tips,
      billsCount: paid.length,
      avgBill,
      byPay,
      topDishes,
      maxQty,
      hourBuckets,
      maxHour,
      avgDiningMins,
      avgPrepMins,
    };
  }, [state.bills, state.orders]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyPin(pinInput.trim(), state.settings.adminPinHash);
    if (ok) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect PIN. Default Owner PIN is 1234.');
    }
  };

  const flashSaved = (msg: string) => {
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(null), 2400);
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    const branch = {
      id: generateId('branch'),
      name: newBranchName.trim(),
      city: newBranchCity.trim() || 'Indore',
      address: newBranchAddress.trim() || state.settings.address,
    };
    syncService.updateSettings({
      branches: [...state.settings.branches, branch],
      activeBranchId: branch.id,
      address: branch.address,
    });
    setNewBranchName('');
    setNewBranchAddress('');
    flashSaved(`Added & switched to ${branch.name}`);
  };

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpnCode.trim()) return;
    syncService.upsertCoupon({
      id: generateId('cpn'),
      code: cpnCode.trim().toUpperCase(),
      type: cpnType,
      value: Math.max(1, Number.parseFloat(cpnValue) || 10),
      minSubtotal: Math.max(0, Number.parseFloat(cpnMin) || 0),
      active: true,
    });
    setCpnCode('');
    flashSaved('Coupon created!');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const updates: Partial<AppState['settings']> = {
      name: name.trim() || state.settings.name,
      tagline: tagline.trim(),
      address: address.trim(),
      gstin: gstin.trim(),
      gstPercent: Math.max(0, Math.min(28, Number.parseFloat(gstPercent) || 5)),
      merchantUpiId: merchantUpiId.trim() || 'merchant@upi',
      googleReviewUrl: googleReviewUrl.trim(),
      defaultSnoozeSeconds: Math.max(5, Number.parseInt(defaultSnoozeSeconds, 10) || 120),
      tableCount: Math.max(1, Math.min(20, Number.parseInt(tableCount, 10) || 12)),
      soundEnabled,
    };
    if (newPin.trim().length >= 4) {
      updates.adminPinHash = await hashPin(newPin.trim());
      setNewPin('');
    }
    if (newCashierPin.trim().length >= 4) {
      updates.cashierPinHash = await hashPin(newCashierPin.trim());
      setNewCashierPin('');
    }
    if (newKitchenPin.trim().length >= 4) {
      updates.kitchenPinHash = await hashPin(newKitchenPin.trim());
      setNewKitchenPin('');
    }
    syncService.updateSettings(updates);
    flashSaved('Settings & staff PINs saved!');
  };

  const startEditDish = (item: MenuItem) => {
    setEditingId(item.id);
    setDishName(item.name);
    setDishDesc(item.shortDesc);
    setDishPrice(String(item.price));
    setDishCategory(item.category);
    setDishPreset(item.preset);
    setDishIsVeg(item.isVeg);
    setDishModelUrl(item.modelUrl ?? '');
  };

  const clearDishForm = () => {
    setEditingId(null);
    setDishName('');
    setDishDesc('');
    setDishPrice('249');
    setDishCategory('Mains');
    setDishPreset('burger');
    setDishIsVeg(true);
    setDishModelUrl('');
  };

  const handleSaveDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishName.trim()) return;
    const presetMeta = DISH_PRESET_OPTIONS.find((p) => p.value === dishPreset);
    const existing = editingId ? state.menu.find((m) => m.id === editingId) : null;

    const dish: MenuItem = existing
      ? {
          ...existing,
          name: dishName.trim(),
          shortDesc: dishDesc.trim() || existing.shortDesc,
          price: Math.max(1, Number.parseFloat(dishPrice) || existing.price),
          category: dishCategory,
          preset: dishPreset,
          isVeg: dishIsVeg,
          modelUrl: dishModelUrl.trim() || undefined,
          emoji: presetMeta?.emoji ?? existing.emoji,
        }
      : {
          id: generateId('dish'),
          name: dishName.trim(),
          shortDesc: dishDesc.trim() || 'Freshly prepared chef special with 3D physics preview',
          description:
            dishDesc.trim() || 'Prepared fresh to order in our kitchen using quality ingredients.',
          category: dishCategory,
          price: Math.max(1, Number.parseFloat(dishPrice) || 249),
          isVeg: dishIsVeg,
          spiceLevel: 1,
          prepMinutes: 12,
          inStock: true,
          preset: dishPreset,
          modelUrl: dishModelUrl.trim() || undefined,
          accentColor: '#F59E0B',
          layerNames: ['Garnish Layer', 'Signature Core', 'Plated Base'],
          customizations: [],
          gradientFrom: '#78350F',
          gradientTo: '#1C1917',
          emoji: presetMeta?.emoji ?? '🍽️',
        };

    syncService.upsertMenuItem(dish);
    clearDishForm();
    flashSaved(existing ? 'Dish updated!' : 'New dish added to menu!');
  };

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://dine3d-restaurant.vercel.app';

  if (!unlocked) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-sm items-center justify-center px-4">
        <form
          onSubmit={handleUnlock}
          className="w-full rounded-3xl border border-violet-500/35 bg-[#141922] p-6 text-center shadow-2xl space-y-4"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-300">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Owner HQ Access</h1>
            <p className="mt-1 text-xs text-slate-400">Default Owner PIN: 1234</p>
          </div>
          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="PIN (1234)"
            className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-4 py-3 text-center text-lg font-bold tracking-[0.35em] text-white focus:border-violet-500 focus:outline-none"
          />
          {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-violet-500 py-3 text-sm font-bold text-white hover:bg-violet-400 cursor-pointer"
          >
            Unlock Owner HQ
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 pb-16 space-y-5">
      {/* Top Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/30 bg-[#141922] p-4">
        <div>
          <h1 className="text-xl font-bold text-white">Owner HQ · Multi-Branch Studio</h1>
          <p className="text-xs text-slate-400">
            Analytics, coupons, Happy Hour, GST export, branding, outlets &amp; QR sheets
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'inventory', label: 'Inventory', icon: Boxes },
              { id: 'crm', label: `CRM (${state.loyaltyAccounts.length})`, icon: MessageCircle },
              { id: 'coupons', label: 'Offers', icon: Tag },
              { id: 'settings', label: 'Settings', icon: Settings },
              { id: 'menu', label: `Menu (${state.menu.length})`, icon: UtensilsCrossed },
              { id: 'qr', label: 'QR', icon: QrCode },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                  tab === item.id
                    ? 'bg-violet-500 text-white'
                    : 'border border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Branch & Brand Accent Bar */}
      <div className="no-print grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-[#141922] p-3.5 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <Building2 className="h-4 w-4 text-violet-400" />
            Active Outlet:
          </span>
          <select
            value={state.settings.activeBranchId}
            onChange={(e) => {
              const found = state.settings.branches.find((b) => b.id === e.target.value);
              if (found) {
                syncService.updateSettings({ activeBranchId: found.id, address: found.address });
                flashSaved(`Switched active outlet to ${found.name}`);
              }
            }}
            className="flex-1 min-w-[200px] rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-1.5 text-xs font-semibold text-white"
          >
            {state.settings.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.city})
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#141922] p-3.5 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <Palette className="h-4 w-4 text-amber-400" />
            Brand Theme:
          </span>
          <div className="flex items-center gap-1.5">
            {ACCENT_OPTIONS.map((opt) => {
              const hex = BRAND_ACCENT_HEX[opt.id];
              const active = state.settings.brandAccent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    syncService.updateSettings({ brandAccent: opt.id });
                    flashSaved(`Theme accent switched to ${opt.label}`);
                  }}
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border cursor-pointer ${
                    active
                      ? 'border-white text-white bg-white/10'
                      : 'border-slate-700 text-slate-400 bg-[#0C0F14]'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: hex }} />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {savedMsg && (
        <div className="no-print rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-300">
          {savedMsg}
        </div>
      )}

      {/* ANALYTICS + GUEST REVIEWS + GST CSV */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(buildZReportText(state))}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Z-Report
            </a>
            <button
              type="button"
              onClick={() => exportBillsToCsv(state.bills, state.settings.name)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CA GST CSV
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Total Revenue</p>
              <p className="mt-1 text-2xl font-bold text-amber-400 tabular-nums">
                {formatINR(analytics.revenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Staff Tips Collected</p>
              <p className="mt-1 text-2xl font-bold text-rose-400 tabular-nums">
                {formatINR(analytics.tips)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Avg Bill Value</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">
                {formatINR(analytics.avgBill)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Loyalty Members</p>
              <p className="mt-1 text-2xl font-bold text-sky-400 tabular-nums">
                {state.loyaltyAccounts.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-3">
              <h2 className="text-sm font-bold text-white">Top-Selling 3D Dishes</h2>
              {analytics.topDishes.length === 0 ? (
                <p className="text-xs text-slate-500">Settle orders to see bestseller rankings.</p>
              ) : (
                <div className="space-y-3">
                  {analytics.topDishes.map((d) => (
                    <div key={d.name} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-200">{d.name}</span>
                        <span className="tabular-nums text-amber-300">
                          {d.qty} sold · {formatINRShort(d.rev)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${(d.qty / analytics.maxQty) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Star className="h-4 w-4 text-amber-400" />
                Recent Guest Reviews ({state.reviews.length})
              </h2>
              {state.reviews.length === 0 ? (
                <p className="text-xs text-slate-500">No guest ratings yet.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {state.reviews.slice(0, 8).map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-800 bg-[#0C0F14] p-2.5 text-xs"
                    >
                      <div className="flex justify-between">
                        <strong className="text-white">{r.dishName}</strong>
                        <span className="text-amber-400">{'★'.repeat(r.rating)}</span>
                      </div>
                      {r.comment && <p className="text-slate-400 mt-0.5">{r.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Rush-Hour Heatmap & Speed Metrics */}
          <div className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">Rush-Hour Heatmap &amp; Kitchen Speed</h2>
              <div className="flex gap-3 text-xs">
                <span className="text-slate-400">
                  Avg Dining: <strong className="text-white">{analytics.avgDiningMins || '—'}m</strong>
                </span>
                <span className="text-slate-400">
                  Avg Prep: <strong className="text-emerald-300">{analytics.avgPrepMins || '—'}m</strong>
                </span>
              </div>
            </div>
            <div className="flex items-end gap-1 h-20 pt-2">
              {analytics.hourBuckets.slice(10, 24).map((count, idx) => {
                const hr = idx + 10;
                const pct = Math.max(8, Math.round((count / analytics.maxHour) * 100));
                return (
                  <div key={hr} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className={`w-full rounded-t ${
                        count > 0 ? 'bg-amber-500' : 'bg-slate-800/80'
                      }`}
                      style={{ height: `${pct}%` }}
                      title={`${hr}:00 — ${count} orders`}
                    />
                    <span className="text-[9px] text-slate-500 tabular-nums">{hr}h</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Day-End P&L Snapshot & Comp Audit Log */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-emerald-500/35 bg-[#141922] p-5 space-y-2 text-xs">
              <h2 className="text-sm font-bold text-white">Day-End Profit &amp; Loss (P&amp;L)</h2>
              {(() => {
                const paid = state.bills.filter((b) => b.status === 'PAID');
                const gross = paid.reduce((a, b) => a + b.subtotal, 0);
                const disc = paid.reduce((a, b) => a + (b.discountAmount ?? 0), 0);
                const comps = state.compLogs.reduce((a, c) => a + c.amount, 0);
                const gst = paid.reduce((a, b) => a + b.cgst + b.sgst, 0);
                const expenses = state.expenses.reduce((a, e) => a + e.amount, 0);
                const net = Math.round(gross - disc - expenses);
                return (
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Gross Food Sales</span>
                      <span className="text-white tabular-nums">{formatINRShort(gross)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Discounts &amp; Coupons</span>
                      <span className="text-amber-300 tabular-nums">-{formatINRShort(disc)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Item Comps Logged</span>
                      <span className="text-rose-300 tabular-nums">{formatINRShort(comps)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">GST Collected (Pass-through)</span>
                      <span className="text-sky-300 tabular-nums">{formatINRShort(gst)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Petty Cash Expenses</span>
                      <span className="text-rose-400 tabular-nums">-{formatINRShort(expenses)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-black">
                      <span className="text-white">Net Operating Profit</span>
                      <span className={net >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {formatINRShort(net)}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-2 text-xs">
              <h2 className="text-sm font-bold text-white">Live Jukebox Control &amp; Comps</h2>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {state.jukebox.map((trk) => (
                  <div key={trk.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#0C0F14] px-2.5 py-1.5">
                    <span className="truncate text-slate-200">{trk.title} ({trk.votes} votes)</span>
                    <button
                      type="button"
                      onClick={() =>
                        syncService.setJukeboxStatus(trk.id, trk.status === 'PLAYING' ? 'DONE' : 'PLAYING')
                      }
                      className={`rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                        trk.status === 'PLAYING'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {trk.status === 'PLAYING' ? 'Playing' : 'Play'}
                    </button>
                  </div>
                ))}
              </div>
              {state.compLogs.length > 0 && (
                <p className="text-[10px] text-rose-300 pt-1">
                  Latest comp: T{state.compLogs[0].tableNumber} — {state.compLogs[0].itemName} (₹{state.compLogs[0].amount})
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INVENTORY / RECIPE AUTO-DEDUCTION TAB */}
      {tab === 'inventory' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">
              Raw Ingredient Stock (Auto-Deducted on Orders)
            </h2>
            <p className="text-xs text-slate-400">
              Every dish automatically subtracts its recipe usage when a guest places an order.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {state.ingredients.map((ing) => {
                const isLow = ing.stock <= ing.lowThreshold;
                return (
                  <div
                    key={ing.id}
                    className={`flex items-center justify-between rounded-xl border p-3 ${
                      isLow
                        ? 'border-rose-500/60 bg-rose-950/30'
                        : 'border-slate-800 bg-[#0C0F14]'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-white flex items-center gap-1.5">
                        {ing.name}
                        {isLow && (
                          <span className="rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white">
                            LOW
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {ing.stock} {ing.unit} remaining (Alert ≤ {ing.lowThreshold} {ing.unit})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => syncService.restockIngredient(ing.id, ing.unit === 'pcs' ? 20 : 5)}
                      className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 cursor-pointer"
                    >
                      +{ing.unit === 'pcs' ? 20 : 5}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CRM, WIN-BACK & BIRTHDAY OFFERS TAB */}
      {tab === 'crm' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">
              Loyalty Guests, Birthdays &amp; Win-Back Offers
            </h2>
            {state.loyaltyAccounts.length === 0 ? (
              <p className="text-xs text-slate-500">
                No loyalty members yet. Guests link their 10-digit number inside the Bill Tracker.
              </p>
            ) : (
              <div className="space-y-2">
                {state.loyaltyAccounts.map((acct) => {
                  const msg = acct.birthday
                    ? `Happy Birthday from ${state.settings.name}! Enjoy 15% OFF your next table with code WELCOME10.`
                    : `We miss you at ${state.settings.name}! Show code WELCOME10 for 10% OFF your next visit. You have ${acct.points} loyalty pts ready!`;
                  return (
                    <div
                      key={acct.phone}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0C0F14] p-3 text-xs"
                    >
                      <div>
                        <strong className="text-white tabular-nums">+91 {acct.phone}</strong>
                        <span className="ml-2 text-amber-300 font-semibold">
                          {acct.points} pts · {acct.visits} visit{acct.visits === 1 ? '' : 's'}
                        </span>
                        {acct.birthday && (
                          <span className="ml-2 rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] text-fuchsia-300">
                            🎂 {acct.birthday}
                          </span>
                        )}
                      </div>
                      <a
                        href={`https://wa.me/91${acct.phone}?text=${encodeURIComponent(msg)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Send Offer
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* COUPONS & HAPPY HOUR TAB */}
      {tab === 'coupons' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-fuchsia-500/35 bg-[#141922] p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white">Happy Hour Auto-Discount</h2>
              <p className="text-xs text-slate-400">
                Automatically applies {state.settings.happyHourDiscountPercent}% off running bills
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                syncService.updateSettings({ happyHourEnabled: !state.settings.happyHourEnabled })
              }
              className={`rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer ${
                state.settings.happyHourEnabled
                  ? 'bg-fuchsia-500 text-white'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {state.settings.happyHourEnabled ? 'HAPPY HOUR ON' : 'Turn On Happy Hour'}
            </button>
          </div>

          <form
            onSubmit={handleAddCoupon}
            className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-white">Create Promo Coupon</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                value={cpnCode}
                onChange={(e) => setCpnCode(e.target.value)}
                placeholder="Code (e.g. SAVE20)"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white uppercase"
              />
              <select
                value={cpnType}
                onChange={(e) => setCpnType(e.target.value as 'PERCENT' | 'FLAT')}
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              >
                <option value="PERCENT">% Off</option>
                <option value="FLAT">Flat ₹ Off</option>
              </select>
              <input
                type="number"
                value={cpnValue}
                onChange={(e) => setCpnValue(e.target.value)}
                placeholder="Value"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={cpnMin}
                onChange={(e) => setCpnMin(e.target.value)}
                placeholder="Min Bill ₹"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-violet-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              + Save Coupon
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#141922] p-4"
              >
                <div>
                  <p className="text-sm font-black text-amber-300">{c.code}</p>
                  <p className="text-xs text-slate-400">
                    {c.type === 'PERCENT' ? `${c.value}% off` : `₹${c.value} flat off`} · Min ₹
                    {c.minSubtotal}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => syncService.deleteCoupon(c.id)}
                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {/* Live Announcement Ticker */}
          <div className="rounded-2xl border border-amber-500/35 bg-[#141922] p-5 space-y-2.5 text-xs">
            <h2 className="text-sm font-bold text-white">Live Announcement Banner (All Guest Phones)</h2>
            <div className="flex flex-wrap gap-2">
              <input
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="e.g. Fresh Jalebi out of the kitchen — 15% off next 30 mins!"
                className="flex-1 min-w-[200px] rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={() => {
                  syncService.updateSettings({ announcementBanner: bannerText.trim() });
                  flashSaved('Live banner pushed to all customer phones!');
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 font-bold text-slate-950 cursor-pointer"
              >
                Push Banner
              </button>
            </div>
          </div>

          {/* Gift Cards Manager */}
          <div className="rounded-2xl border border-emerald-500/35 bg-[#141922] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Digital Gift Cards</h2>
            <div className="flex flex-wrap gap-2">
              <input
                value={gcCode}
                onChange={(e) => setGcCode(e.target.value)}
                placeholder="Code e.g. GIFT1000"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-white uppercase"
              />
              <input
                type="number"
                value={gcVal}
                onChange={(e) => setGcVal(e.target.value)}
                placeholder="₹ Value"
                className="w-24 rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!gcCode.trim()) return;
                  syncService.upsertGiftCard({
                    id: generateId('gc'),
                    code: gcCode.trim().toUpperCase(),
                    value: Math.max(50, Number(gcVal) || 500),
                    active: true,
                  });
                  setGcCode('');
                  flashSaved('Gift card created!');
                }}
                className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-slate-950 cursor-pointer"
              >
                Create Card
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {state.giftCards.map((gc) => (
                <span
                  key={gc.id}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold border ${
                    gc.active
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 bg-slate-800 text-slate-500 line-through'
                  }`}
                >
                  {gc.code} · ₹{gc.value}
                </span>
              ))}
            </div>
          </div>

          {/* Wi-Fi QR Poster Credentials */}
          <div className="rounded-2xl border border-sky-500/35 bg-[#141922] p-5 space-y-2.5 text-xs">
            <h2 className="text-sm font-bold text-white">Café Wi-Fi QR Setup (Shown on QR Poster)</h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={wifiName}
                onChange={(e) => setWifiName(e.target.value)}
                placeholder="Wi-Fi Name"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-white"
              />
              <input
                value={wifiPass}
                onChange={(e) => setWifiPass(e.target.value)}
                placeholder="Wi-Fi Password"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={() => {
                  syncService.updateSettings({ wifiName: wifiName.trim(), wifiPassword: wifiPass.trim() });
                  flashSaved('Wi-Fi QR updated!');
                }}
                className="rounded-xl bg-sky-500 px-4 py-2 font-bold text-slate-950 cursor-pointer"
              >
                Save Wi-Fi
              </button>
            </div>
          </div>
        </div>
      )}

      

      {/* SETTINGS & MULTI-BRANCH TAB */}
      {tab === 'settings' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddBranch}
            className="rounded-2xl border border-violet-500/30 bg-[#141922] p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Building2 className="h-4 w-4 text-violet-400" />
              Add New Branch / Outlet
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder="Outlet Name (e.g. Bhawarkua)"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
              <input
                value={newBranchCity}
                onChange={(e) => setNewBranchCity(e.target.value)}
                placeholder="City"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
              <input
                value={newBranchAddress}
                onChange={(e) => setNewBranchAddress(e.target.value)}
                placeholder="Street Address"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-violet-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              + Add &amp; Activate Outlet
            </button>
          </form>

          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-400">Restaurant Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Tagline</label>
                <input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-400">Address (on Bills)</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Merchant UPI ID</label>
                <input
                  value={merchantUpiId}
                  onChange={(e) => setMerchantUpiId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Google Review URL</label>
                <input
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">GSTIN</label>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">GST %</label>
                <input
                  type="number"
                  step="0.5"
                  value={gstPercent}
                  onChange={(e) => setGstPercent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Default Snooze (s)</label>
                <input
                  type="number"
                  min={5}
                  value={defaultSnoozeSeconds}
                  onChange={(e) => setDefaultSnoozeSeconds(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Table Count (1–20)</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={tableCount}
                  onChange={(e) => setTableCount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">New Owner PIN</label>
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Default 1234"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">New Cashier PIN</label>
                <input
                  type="password"
                  value={newCashierPin}
                  onChange={(e) => setNewCashierPin(e.target.value)}
                  placeholder="Default 2222"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">New Kitchen PIN</label>
                <input
                  type="password"
                  value={newKitchenPin}
                  onChange={(e) => setNewKitchenPin(e.target.value)}
                  placeholder="Default 3333"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="h-4 w-4 rounded accent-amber-500"
              />
              Enable default chimes across Customer, Kitchen, Cashier &amp; Terminal
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  syncService.resetDemoData();
                  flashSaved('Demo data reset to defaults.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Data
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                Save Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MENU EDITOR TAB */}
      {tab === 'menu' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveDish}
            className="rounded-2xl border border-slate-800 bg-[#141922] p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="h-4 w-4 text-amber-400" />
              {editingId ? 'Edit Dish' : 'Add New Dish'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                required
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                placeholder="Dish name"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                required
                value={dishPrice}
                onChange={(e) => setDishPrice(e.target.value)}
                placeholder="Price (₹)"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
              <select
                value={dishCategory}
                onChange={(e) => setDishCategory(e.target.value as MenuCategory)}
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={dishPreset}
                onChange={(e) => setDishPreset(e.target.value as DishPreset)}
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              >
                {DISH_PRESET_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    3D Preset: {p.emoji} {p.label}
                  </option>
                ))}
              </select>
              <input
                value={dishModelUrl}
                onChange={(e) => setDishModelUrl(e.target.value)}
                placeholder="Optional AR .glb URL"
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
              />
              <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dishIsVeg}
                  onChange={(e) => setDishIsVeg(e.target.checked)}
                  className="accent-emerald-500"
                />
                Vegetarian Dish
              </label>
            </div>
            <input
              value={dishDesc}
              onChange={(e) => setDishDesc(e.target.value)}
              placeholder="Short appetizing description"
              className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {editingId ? 'Update Dish' : 'Add Dish'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={clearDishForm}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.menu.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#141922] p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-3xl">{item.emoji}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{item.name}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {formatINRShort(item.price)} · {item.category}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => syncService.toggleDishStock(item.id)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold cursor-pointer ${
                      item.inStock
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {item.inStock ? 'In Stock' : 'Out'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditDish(item)}
                    className="rounded-lg border border-slate-700 px-2.5 py-1 text-[10px] font-semibold text-slate-200 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => syncService.deleteMenuItem(item.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* QR STICKERS TAB */}
      {tab === 'qr' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-sky-500/40 bg-white p-4 text-slate-950 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-sky-700">Table Tent Wi-Fi QR</p>
              <p className="text-lg font-extrabold">{state.settings.name}</p>
              <p className="text-xs text-slate-700">Network: <strong>{state.settings.wifiName || 'Guest'}</strong></p>
              <p className="text-xs text-slate-700">Password: <strong>{state.settings.wifiPassword || 'Open'}</strong></p>
            </div>
            <QRCodeSVG
              value={`WIFI:T:WPA;S:${state.settings.wifiName || 'Guest'};P:${state.settings.wifiPassword || ''};;`}
              size={84}
            />
          </div>
          <div className="no-print flex items-center justify-between rounded-2xl border border-slate-800 bg-[#141922] p-4">
            <p className="text-xs text-slate-300">
              Generating <strong className="text-white">{state.settings.tableCount}</strong>{' '}
              printable table QR stickers linked to{' '}
              <span className="font-mono text-amber-300">{origin}/menu?table=X</span>
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print QR Sheet
            </button>
          </div>

          <div className="qr-print-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {Array.from({ length: state.settings.tableCount }, (_, idx) => {
              const tableNum = idx + 1;
              const url = `${origin}/menu?table=${tableNum}`;
              return (
                <div
                  key={tableNum}
                  className="qr-print-card flex flex-col items-center rounded-2xl border border-slate-700 bg-white p-4 text-slate-950 text-center shadow-md"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {state.settings.name}
                  </p>
                  <div className="my-2.5">
                    <QRCodeSVG value={url} size={132} level="M" />
                  </div>
                  <p className="text-lg font-extrabold text-slate-950">TABLE {tableNum}</p>
                  <p className="text-[10px] font-semibold text-amber-700">
                    Scan to explore 3D Menu &amp; Order
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
