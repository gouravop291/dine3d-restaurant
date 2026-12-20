import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Settings,
  Trash2,
  UtensilsCrossed,
  QrCode,
} from 'lucide-react';
import type { AppState, DishPreset, MenuCategory, MenuItem } from '../types';
import { DISH_PRESET_OPTIONS } from '../three3d/dishes';
import { syncService } from '../services/syncService';
import { formatINRShort, generateId, hashPin, verifyPin } from '../utils/format';

interface AdminViewProps {
  state: AppState;
}

const CATEGORIES: MenuCategory[] = ['Starters', 'Mains', 'Fast Food', 'Drinks', 'Desserts'];

export function AdminView({ state }: AdminViewProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<'settings' | 'menu' | 'qr'>('settings');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Settings form state
  const [name, setName] = useState(state.settings.name);
  const [tagline, setTagline] = useState(state.settings.tagline);
  const [address, setAddress] = useState(state.settings.address);
  const [gstin, setGstin] = useState(state.settings.gstin);
  const [gstPercent, setGstPercent] = useState(String(state.settings.gstPercent));
  const [merchantUpiId, setMerchantUpiId] = useState(state.settings.merchantUpiId);
  const [defaultSnoozeSeconds, setDefaultSnoozeSeconds] = useState(
    String(state.settings.defaultSnoozeSeconds)
  );
  const [tableCount, setTableCount] = useState(String(state.settings.tableCount));
  const [soundEnabled, setSoundEnabled] = useState(state.settings.soundEnabled);
  const [newPin, setNewPin] = useState('');

  // Menu editor form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishPrice, setDishPrice] = useState('249');
  const [dishCategory, setDishCategory] = useState<MenuCategory>('Mains');
  const [dishPreset, setDishPreset] = useState<DishPreset>('burger');
  const [dishIsVeg, setDishIsVeg] = useState(true);
  const [dishModelUrl, setDishModelUrl] = useState('');

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyPin(pinInput.trim(), state.settings.adminPinHash);
    if (ok) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect PIN. Default demo PIN is 1234.');
    }
  };

  const flashSaved = (msg: string) => {
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(null), 2400);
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
      defaultSnoozeSeconds: Math.max(5, Number.parseInt(defaultSnoozeSeconds, 10) || 120),
      tableCount: Math.max(1, Math.min(20, Number.parseInt(tableCount, 10) || 12)),
      soundEnabled,
    };
    if (newPin.trim().length >= 4) {
      updates.adminPinHash = await hashPin(newPin.trim());
      setNewPin('');
    }
    syncService.updateSettings(updates);
    flashSaved('Restaurant settings saved & synced!');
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
          className="w-full rounded-3xl border border-slate-800 bg-[#141922] p-6 text-center shadow-2xl space-y-4"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Admin & Table QR Access</h1>
            <p className="mt-1 text-xs text-slate-400">Enter PIN to manage menu, GST & QR codes</p>
          </div>
          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="PIN (default 1234)"
            className="w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-4 py-3 text-center text-lg font-bold tracking-[0.35em] text-white focus:border-amber-500 focus:outline-none"
          />
          {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            Unlock Admin
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 pb-16 space-y-5">
      {/* Header & Tab Pills */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#141922] p-4">
        <div>
          <h1 className="text-xl font-bold text-white">Admin, Menu & Table QR Studio</h1>
          <p className="text-xs text-slate-400">Changes sync immediately to all tables & cashier</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              tab === 'settings'
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </button>
          <button
            type="button"
            onClick={() => setTab('menu')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              tab === 'menu'
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5" />
            Menu ({state.menu.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              tab === 'qr'
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            Table QR Stickers
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="no-print rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-300">
          {savedMsg}
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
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
              <label className="text-xs font-semibold text-slate-400">Merchant UPI ID (Real QR)</label>
              <input
                value={merchantUpiId}
                onChange={(e) => setMerchantUpiId(e.target.value)}
                placeholder="yourshop@upi"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">GSTIN (Optional)</label>
              <input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">GST % (Split CGST/SGST)</label>
              <input
                type="number"
                step="0.5"
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">
                Default Snooze Duration (Seconds)
              </label>
              <input
                type="number"
                min={5}
                value={defaultSnoozeSeconds}
                onChange={(e) => setDefaultSnoozeSeconds(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white tabular-nums"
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
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2.5 text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">
                Change Admin PIN (Optional)
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="New 4+ digit PIN"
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
            Enable default chimes across Customer, Cashier & Terminal
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => {
                syncService.resetDemoData();
                flashSaved('Demo data reset to defaults.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
          </div>
        </form>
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
                className="rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs text-white tabular-nums"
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
                placeholder="Optional custom .glb URL"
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
                      {formatINRShort(item.price)} · {item.category} · 3D: {item.preset}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => syncService.upsertMenuItem({ ...item, inStock: !item.inStock })}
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
                    title="Delete dish"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRINTABLE TABLE QR STICKERS TAB */}
      {tab === 'qr' && (
        <div className="space-y-4">
          <div className="no-print flex items-center justify-between rounded-2xl border border-slate-800 bg-[#141922] p-4">
            <p className="text-xs text-slate-300">
              Generating <strong className="text-white">{state.settings.tableCount}</strong>{' '}
              printable table QR stickers linked to <span className="font-mono text-amber-300">{origin}/menu?table=X</span>
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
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
                    Scan to explore 3D Menu & Order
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
