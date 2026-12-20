import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChefHat, Clock, Flame, PackageX, Printer, UserCheck, X } from 'lucide-react';
import type { AppState, KitchenStation, Order } from '../types';
import { syncService } from '../services/syncService';
import { formatDateTime, formatElapsed, formatTime } from '../utils/format';
import { playCashierNewOrderChime, unlockAudio } from '../utils/audio';

interface KitchenViewProps {
  state: AppState;
}

const STATIONS: Array<{ id: 'ALL' | KitchenStation; label: string }> = [
  { id: 'ALL', label: 'All Stations' },
  { id: 'GRILL', label: 'Grill' },
  { id: 'TANDOOR', label: 'Tandoor' },
  { id: 'BAR', label: 'Bar' },
  { id: 'DESSERT', label: 'Dessert' },
];

export function KitchenView({ state }: KitchenViewProps) {
  const [now, setNow] = useState(Date.now());
  const [kotOrder, setKotOrder] = useState<Order | null>(null);
  const [mobileCol, setMobileCol] = useState<'NEW' | 'IN_PROCESS' | 'COMPLETED'>('NEW');
  const [stationFilter, setStationFilter] = useState<'ALL' | KitchenStation>('ALL');
  const [stockOpen, setStockOpen] = useState(false);
  const [chefName, setChefName] = useState('');
  const [shiftMsg, setShiftMsg] = useState<string | null>(null);
  const prevNewCountRef = useRef(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const menuPrepMap = useMemo(
    () => new Map(state.menu.map((m) => [m.id, m.prepMinutes])),
    [state.menu]
  );

  const matchesStation = (order: Order) =>
    stationFilter === 'ALL' || order.items.some((i) => i.station === stationFilter);

  const newOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'NEW' && matchesStation(o))
        .sort((a, b) => a.createdAt - b.createdAt),
    [state.orders, stationFilter]
  );

  const preparingOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'IN_PROCESS' && matchesStation(o))
        .sort((a, b) => (a.startedAt ?? a.createdAt) - (b.startedAt ?? b.createdAt)),
    [state.orders, stationFilter]
  );

  const readyOrders = useMemo(
    () =>
      state.orders
        .filter(
          (o) => (o.status === 'COMPLETED' || o.status === 'ACKNOWLEDGED') && matchesStation(o)
        )
        .sort((a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt))
        .slice(0, 12),
    [state.orders, stationFilter]
  );

  const soldOutCount = useMemo(
    () => state.menu.filter((m) => !m.inStock).length,
    [state.menu]
  );

  const getSlaState = (order: Order) => {
    const targetMins = Math.max(
      6,
      ...order.items.map((i) => menuPrepMap.get(i.dishId) ?? 12)
    );
    const elapsedMins = Math.max(0, (now - (order.startedAt ?? order.createdAt)) / 60000);
    const ratio = elapsedMins / targetMins;
    if (ratio >= 1) {
      return {
        label: 'LATE',
        border: 'border-rose-500 shadow-rose-900/30',
        badge: 'bg-rose-500 text-white animate-pulse',
        targetMins,
      };
    }
    if (ratio >= 0.7) {
      return {
        label: 'HURRY',
        border: 'border-amber-400',
        badge: 'bg-amber-400 text-slate-950',
        targetMins,
      };
    }
    return {
      label: `SLA ${targetMins}m`,
      border: 'border-emerald-500/50',
      badge: 'bg-emerald-500/20 text-emerald-300',
      targetMins,
    };
  };

  useEffect(() => {
    if (newOrders.length > prevNewCountRef.current && state.settings.soundEnabled) {
      playCashierNewOrderChime();
    }
    prevNewCountRef.current = newOrders.length;
  }, [newOrders.length, state.settings.soundEnabled]);

  // Repeat alert escalation if any NEW ticket sits unattended > 2 minutes
  useEffect(() => {
    if (!state.settings.soundEnabled) return;
    const id = window.setInterval(() => {
      const hasOverdueNew = newOrders.some((o) => Date.now() - o.createdAt > 120000);
      if (hasOverdueNew) playCashierNewOrderChime();
    }, 30000);
    return () => window.clearInterval(id);
  }, [newOrders, state.settings.soundEnabled]);

  const queueLoadMinutes = Math.min(20, preparingOrders.length * 3);
  const loadLevel =
    preparingOrders.length >= 5
      ? { label: 'HIGH LOAD', cls: 'border-rose-500/50 bg-rose-500/15 text-rose-300' }
      : preparingOrders.length >= 2
        ? { label: 'MODERATE', cls: 'border-amber-500/50 bg-amber-500/15 text-amber-300' }
        : { label: 'FAST PREP', cls: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300' };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      // Ignore
    }
  };

  const handleShiftPunch = () => {
    if (!chefName.trim()) return;
    const action = syncService.punchStaffShift(chefName, 'KITCHEN');
    setShiftMsg(`${chefName.trim()} clocked ${action === 'IN' ? 'IN ✓' : 'OUT'}`);
    window.setTimeout(() => setShiftMsg(null), 2600);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-4 pb-16 space-y-4">
      {/* KDS Summary Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-500/30 bg-[#141922] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
              Live Kitchen Tickets
              {newOrders.length > 0 && (
                <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-xs font-black text-white animate-pulse tabular-nums">
                  {newOrders.length} NEW
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-400">
              Station routing · SLA timers · 1-tap 86&apos;d stock sync &amp; buzz guest
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${loadLevel.cls}`}
          >
            <Flame className="h-3.5 w-3.5" />
            {loadLevel.label} · +{queueLoadMinutes}m queue
          </span>
          <button
            type="button"
            onClick={() => setStockOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
              soldOutCount > 0
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-orange-500'
            }`}
          >
            <PackageX className="h-3.5 w-3.5" />
            86&apos;d / Stock {soldOutCount > 0 ? `(${soldOutCount} Out)` : ''}
          </button>
          <button
            type="button"
            onClick={() => unlockAudio()}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-orange-500 cursor-pointer"
          >
            Enable Chime
          </button>
        </div>
      </div>

      {/* Station Routing Pills + Quick Chef Shift */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#141922] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStationFilter(s.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                stationFilter === s.id
                  ? 'bg-orange-500 text-slate-950'
                  : 'border border-slate-700 bg-[#0C0F14] text-slate-300 hover:border-orange-500/50'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <UserCheck className="h-4 w-4 text-emerald-400" />
          <input
            value={chefName}
            onChange={(e) => setChefName(e.target.value)}
            placeholder="Chef name"
            className="w-32 rounded-lg border border-slate-700 bg-[#0C0F14] px-2.5 py-1 text-xs text-white"
          />
          <button
            type="button"
            onClick={handleShiftPunch}
            className="rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Punch In / Out
          </button>
          {shiftMsg && <span className="text-emerald-300 font-semibold">{shiftMsg}</span>}
        </div>
      </div>

      {/* Mobile Tabs */}
      <div className="no-print grid grid-cols-3 gap-2 lg:hidden">
        {(
          [
            { id: 'NEW', label: `New (${newOrders.length})` },
            { id: 'IN_PROCESS', label: `Cooking (${preparingOrders.length})` },
            { id: 'COMPLETED', label: `Ready (${readyOrders.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileCol(tab.id)}
            className={`rounded-xl py-2.5 text-xs font-bold cursor-pointer ${
              mobileCol === tab.id
                ? 'bg-orange-500 text-slate-950'
                : 'border border-slate-800 bg-[#141922] text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3-Column Chef Display */}
      <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Column 1: New */}
        <div className={`${mobileCol === 'NEW' ? 'block' : 'hidden'} lg:block space-y-3`}>
          <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-rose-400">
            1. Incoming Tickets ({newOrders.length})
          </h2>
          {newOrders.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              All caught up — no new tickets
            </div>
          )}
          {newOrders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border-2 border-rose-500/50 bg-[#18141a] p-4 space-y-3 shadow-lg"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-sm font-black text-rose-300 tabular-nums">
                    {order.orderType === 'ZOMATO' || order.orderType === 'SWIGGY'
                      ? `${order.orderType} ${order.pickupToken ?? ''}`
                      : order.orderType === 'TAKEAWAY'
                        ? `PICKUP ${order.pickupToken ?? 'TK'}`
                        : `TABLE ${order.tableNumber} · R${order.roundNumber}`}
                  </span>
                  {order.orderType === 'ZOMATO' && (
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                      ZOMATO
                    </span>
                  )}
                  {order.orderType === 'SWIGGY' && (
                    <span className="rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                      SWIGGY
                    </span>
                  )}
                  {order.orderType === 'TAKEAWAY' && (
                    <span className="rounded bg-sky-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                      PACK
                    </span>
                  )}
                  {now - order.createdAt > 120000 && (
                    <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white animate-pulse">
                      URGENT
                    </span>
                  )}
                  <p className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatElapsed(order.createdAt, now)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setKotOrder(order)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-orange-500 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  KOT
                </button>
              </div>

              <ul className="space-y-2 border-t border-slate-800 pt-2.5">
                {order.items.map((item, idx) => {
                  const isJain =
                    item.note.toLowerCase().includes('jain') ||
                    item.note.toLowerCase().includes('no onion') ||
                    item.note.toLowerCase().includes('bina pyaaz');
                  return (
                    <li key={idx} className="text-sm">
                      <div className="flex items-start gap-2 font-bold text-white">
                        <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-xs text-orange-300 tabular-nums">
                          {item.quantity}×
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="leading-snug">{item.name}</p>
                            {item.station && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
                                {item.station}
                              </span>
                            )}
                            {isJain && (
                              <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                                JAIN
                              </span>
                            )}
                            {item.spicePreference && (
                              <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-bold text-rose-200">
                                🌶 {item.spicePreference}
                              </span>
                            )}
                          </div>
                          {item.addedBy && (
                            <span className="text-[10px] font-medium text-sky-300">
                              for {item.addedBy}
                            </span>
                          )}
                          {item.selectedCustomizations.length > 0 && (
                            <p className="text-xs font-medium text-amber-300">
                              + {item.selectedCustomizations.map((c) => c.label).join(', ')}
                            </p>
                          )}
                          {item.note && (
                            <p className="text-xs font-semibold italic text-rose-300">
                              NOTE: {item.note}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  syncService.updateOrderStatus(order.id, 'IN_PROCESS');
                }}
                className="w-full rounded-xl bg-orange-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-orange-400 transition-colors cursor-pointer"
              >
                Start Cooking →
              </button>
            </div>
          ))}
        </div>

        {/* Column 2: Preparing */}
        <div className={`${mobileCol === 'IN_PROCESS' ? 'block' : 'hidden'} lg:block space-y-3`}>
          <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-amber-400">
            2. On the Flame ({preparingOrders.length})
          </h2>
          {preparingOrders.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              No dishes currently cooking
            </div>
          )}
          {preparingOrders.map((order) => {
            const sla = getSlaState(order);
            return (
              <div
                key={order.id}
                className={`rounded-2xl border-2 bg-[#1a1711] p-4 space-y-3 shadow-lg ${sla.border}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-sm font-black text-amber-300 tabular-nums">
                      {order.orderType === 'TAKEAWAY'
                        ? `PICKUP ${order.pickupToken ?? 'TK'}`
                        : `TABLE ${order.tableNumber} · R${order.roundNumber}`}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${sla.badge}`}>
                      {sla.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setKotOrder(order)}
                      className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-amber-300 cursor-pointer"
                      title="Print KOT"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs font-bold text-amber-200 tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      {formatElapsed(order.startedAt ?? order.createdAt, now)}
                    </span>
                  </div>
                </div>

                <ul className="space-y-1.5 border-t border-slate-800 pt-2.5">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="text-sm font-semibold text-white">
                      <span className="text-amber-400 tabular-nums mr-1.5">{item.quantity}×</span>
                      {item.name}
                      {item.spicePreference && (
                        <span className="ml-1.5 text-[10px] text-rose-300">
                          🌶 {item.spicePreference}
                        </span>
                      )}
                      {item.note && (
                        <p className="pl-6 text-[11px] italic text-amber-200/80">
                          Note: {item.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => syncService.updateOrderStatus(order.id, 'COMPLETED')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  Mark Ready (Buzz Guest)
                </button>
              </div>
            );
          })}
        </div>

        {/* Column 3: Ready */}
        <div className={`${mobileCol === 'COMPLETED' ? 'block' : 'hidden'} lg:block space-y-3`}>
          <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
            3. Ready / Dispatched ({readyOrders.length})
          </h2>
          {readyOrders.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              No dishes on the pass yet
            </div>
          )}
          {readyOrders.map((order) => {
            const isSnoozed = Boolean(order.snoozedUntil && order.snoozedUntil > now);
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-emerald-500/35 bg-[#121a17] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white tabular-nums">
                    {order.orderType === 'TAKEAWAY'
                      ? `Pickup ${order.pickupToken ?? 'TK'}`
                      : `Table ${order.tableNumber} · R${order.roundNumber}`}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      order.status === 'ACKNOWLEDGED'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : isSnoozed
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300 animate-pulse'
                    }`}
                  >
                    {order.status === 'ACKNOWLEDGED'
                      ? 'Picked Up ✓'
                      : isSnoozed
                        ? 'Snoozed'
                        : 'Buzzing Guest...'}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                </p>
                <p className="text-[11px] text-slate-500">
                  Ready at {formatTime(order.completedAt ?? order.createdAt)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 1-Tap 86'd / Sold Out Modal */}
      {stockOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-3xl border border-orange-500/40 bg-[#141922] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <strong className="text-sm text-white">1-Tap Kitchen Stock Sync (86&apos;d)</strong>
              <button
                type="button"
                onClick={() => setStockOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Tap a dish to mark it Sold Out. Updates all customer phones immediately.
            </p>
            <div className="flex-1 overflow-y-auto space-y-2">
              {state.menu.map((dish) => (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => syncService.toggleDishStock(dish.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs font-bold cursor-pointer ${
                    dish.inStock
                      ? 'border-emerald-500/35 bg-emerald-950/25 text-white'
                      : 'border-rose-500/50 bg-rose-950/40 text-rose-200'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-xl">{dish.emoji}</span>
                    {dish.name}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] ${
                      dish.inStock
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {dish.inStock ? 'IN STOCK' : 'SOLD OUT'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* KOT Print Modal */}
      {kotOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xs rounded-3xl border border-slate-700 bg-[#141922] p-4 space-y-3">
            <div className="no-print flex items-center justify-between">
              <strong className="text-sm text-white">Kitchen Order Ticket</strong>
              <button
                type="button"
                onClick={() => setKotOrder(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="thermal-receipt rounded-xl bg-white p-4 text-slate-950 font-mono text-xs space-y-2">
              <div className="text-center border-b border-dashed border-slate-500 pb-2">
                <p className="font-black text-sm">
                  {kotOrder.orderType === 'TAKEAWAY' ? '*** TAKEAWAY KOT ***' : '*** KOT ***'}
                </p>
                <p className="font-bold">
                  {kotOrder.orderType === 'TAKEAWAY'
                    ? `TOKEN ${kotOrder.pickupToken ?? 'TK'}`
                    : `TABLE ${kotOrder.tableNumber} · ROUND ${kotOrder.roundNumber}`}
                </p>
                <p className="text-[10px]">{formatDateTime(kotOrder.createdAt)}</p>
              </div>
              <div className="space-y-1.5 py-1">
                {kotOrder.items.map((item, idx) => (
                  <div key={idx}>
                    <p className="font-bold">
                      {item.quantity} × {item.name}
                    </p>
                    {item.spicePreference && (
                      <p className="text-[10px] pl-3">Spice: {item.spicePreference}</p>
                    )}
                    {item.selectedCustomizations.length > 0 && (
                      <p className="text-[10px] pl-3">
                        + {item.selectedCustomizations.map((c) => c.label).join(', ')}
                      </p>
                    )}
                    {item.note && <p className="text-[10px] pl-3 italic">NOTE: {item.note}</p>}
                    {item.addedBy && <p className="text-[10px] pl-3">Guest: {item.addedBy}</p>}
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={handlePrint}
              className="no-print w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-orange-500 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print KOT
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
