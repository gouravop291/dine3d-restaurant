import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Banknote,
  Bell,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Hand,
  Heart,
  LayoutGrid,
  MessageCircle,
  Printer,
  Receipt,
  RefreshCw,
  Smartphone,
  TrendingUp,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AppState,
  Language,
  Order,
  PaymentMethod,
  TableBill,
  TableRequestType,
} from '../types';
import { syncService } from '../services/syncService';
import { cardTerminalAdapter } from '../services/cardTerminalAdapter';
import {
  buildUpiUri,
  formatDateTime,
  formatElapsed,
  formatINR,
  formatINRShort,
  formatTime,
  safeCopyText,
} from '../utils/format';
import { playCashierNewOrderChime, unlockAudio } from '../utils/audio';
import { getT } from '../utils/i18n';
import { buildWhatsAppBillUrl } from '../utils/whatsapp';

interface CashierViewProps {
  state: AppState;
  onNavigate: (path: string) => void;
  lang: Language;
}

const REQ_LABELS: Record<TableRequestType, string> = {
  WATER: 'Water',
  CUTLERY: 'Cutlery / Tissue',
  CLEAN_TABLE: 'Clean Table',
  BILL: 'Bring Bill',
};

export function CashierView({ state, onNavigate, lang }: CashierViewProps) {
  const t = getT(lang);
  const [activeTab, setActiveTab] = useState<'board' | 'floor' | 'sales'>('board');
  const [mobileCol, setMobileCol] = useState<'NEW' | 'IN_PROCESS' | 'COMPLETED' | 'BILLS'>('NEW');
  const [now, setNow] = useState(Date.now());
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [kotOrder, setKotOrder] = useState<Order | null>(null);
  const [activePayMethod, setActivePayMethod] = useState<PaymentMethod>('UPI');
  const [splitCount, setSplitCount] = useState(1);
  const [cashInput, setCashInput] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const prevNewCountRef = useRef(0);
  const prevReqCountRef = useRef(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const newOrders = useMemo(
    () => state.orders.filter((o) => o.status === 'NEW').sort((a, b) => a.createdAt - b.createdAt),
    [state.orders]
  );
  const inProcessOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'IN_PROCESS')
        .sort((a, b) => (a.startedAt ?? a.createdAt) - (b.startedAt ?? b.createdAt)),
    [state.orders]
  );
  const completedOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'COMPLETED' || o.status === 'ACKNOWLEDGED')
        .sort((a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt)),
    [state.orders]
  );
  const openBills = useMemo(
    () => state.bills.filter((b) => b.status === 'OPEN').sort((a, b) => a.tableNumber - b.tableNumber),
    [state.bills]
  );
  const paidBills = useMemo(
    () =>
      state.bills
        .filter((b) => b.status === 'PAID')
        .sort((a, b) => (b.paidAt ?? 0) - (a.paidAt ?? 0)),
    [state.bills]
  );
  const openTableRequests = useMemo(
    () =>
      state.tableRequests
        .filter((r) => r.status === 'OPEN')
        .sort((a, b) => b.createdAt - a.createdAt),
    [state.tableRequests]
  );

  // Table Occupancy Heatmap status computation
  const tableHeatmap = useMemo(() => {
    const count = Math.max(1, Math.min(20, state.settings.tableCount || 12));
    return Array.from({ length: count }, (_, idx) => {
      const tableNum = idx + 1;
      const openBillForTable = openBills.find((b) => b.tableNumber === tableNum);
      const reqs = openTableRequests.filter((r) => r.tableNumber === tableNum);
      const hasBillReq = reqs.some((r) => r.type === 'BILL');
      const hasCleanReq = reqs.some((r) => r.type === 'CLEAN_TABLE');
      const activeOrders = state.orders.filter(
        (o) => o.tableNumber === tableNum && o.status !== 'PAID'
      );

      let status: 'FREE' | 'OCCUPIED' | 'BILL' | 'CLEAN' = 'FREE';
      if (hasBillReq) status = 'BILL';
      else if (hasCleanReq) status = 'CLEAN';
      else if (openBillForTable || activeOrders.length > 0) status = 'OCCUPIED';

      return { tableNum, status, openBillForTable, activeCount: activeOrders.length };
    });
  }, [state.settings.tableCount, openBills, openTableRequests, state.orders]);

  useEffect(() => {
    if (newOrders.length > prevNewCountRef.current && state.settings.soundEnabled) {
      playCashierNewOrderChime();
    }
    prevNewCountRef.current = newOrders.length;
  }, [newOrders.length, state.settings.soundEnabled]);

  useEffect(() => {
    if (openTableRequests.length > prevReqCountRef.current && state.settings.soundEnabled) {
      playCashierNewOrderChime();
    }
    prevReqCountRef.current = openTableRequests.length;
  }, [openTableRequests.length, state.settings.soundEnabled]);

  const selectedBill = useMemo(
    () => state.bills.find((b) => b.id === selectedBillId) ?? null,
    [state.bills, selectedBillId]
  );

  const openPayModal = (bill: TableBill, method?: PaymentMethod) => {
    unlockAudio();
    const chosen = method ?? bill.paymentMethod;
    setSelectedBillId(bill.id);
    setActivePayMethod(chosen);
    setSplitCount(1);
    setCashInput(String(bill.grandTotal));
    setCopiedUpi(false);
    if (chosen === 'CARD' && bill.status === 'OPEN') {
      void cardTerminalAdapter.pushPayment(bill, state.settings.name);
    }
  };

  const handleSwitchPayMethod = (method: PaymentMethod) => {
    setActivePayMethod(method);
    if (!selectedBill || selectedBill.status !== 'OPEN') return;
    syncService.setBillPaymentMethod(selectedBill.id, method);
    if (method === 'CARD') {
      void cardTerminalAdapter.pushPayment(selectedBill, state.settings.name);
    }
  };

  const handleConfirmUpiPaid = () => {
    if (!selectedBill) return;
    syncService.markBillPaid({
      billId: selectedBill.id,
      paymentMethod: 'UPI',
    });
  };

  const cashReceivedNum = Number.parseFloat(cashInput) || 0;
  const changeToReturn = selectedBill ? Math.max(0, cashReceivedNum - selectedBill.grandTotal) : 0;

  const handleConfirmCashPaid = () => {
    if (!selectedBill) return;
    syncService.markBillPaid({
      billId: selectedBill.id,
      paymentMethod: 'CASH',
      cashReceived:
        cashReceivedNum >= selectedBill.grandTotal ? cashReceivedNum : selectedBill.grandTotal,
      changeReturned: changeToReturn,
    });
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      // Ignore
    }
  };

  const perPersonAmount = selectedBill
    ? Number((selectedBill.grandTotal / Math.max(1, splitCount)).toFixed(2))
    : 0;

  const baseSelectedTotal = selectedBill
    ? selectedBill.grandTotal - (selectedBill.tipAmount ?? 0)
    : 0;

  const upiUri = selectedBill
    ? buildUpiUri({
        settings: state.settings,
        tableNumber: selectedBill.tableNumber,
        billId: selectedBill.id,
        amount: splitCount > 1 ? perPersonAmount : selectedBill.grandTotal,
      })
    : '';

  const terminalReq =
    selectedBill && state.terminalRequest?.billId === selectedBill.id
      ? state.terminalRequest
      : null;

  const salesStats = useMemo(() => {
    const totals = { revenue: 0, tips: 0, upi: 0, cash: 0, card: 0, count: paidBills.length };
    for (const b of paidBills) {
      totals.revenue += b.grandTotal;
      totals.tips += b.tipAmount ?? 0;
      if (b.paymentMethod === 'UPI') totals.upi += b.grandTotal;
      else if (b.paymentMethod === 'CASH') totals.cash += b.grandTotal;
      else totals.card += b.grandTotal;
    }
    return totals;
  }, [paidBills]);

  return (
    <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-4 pb-16">
      {/* Live Waiter Call Alerts Bar */}
      {openTableRequests.length > 0 && (
        <div className="no-print mb-3 rounded-2xl border border-sky-500/45 bg-sky-950/50 p-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300 mr-1">
            <Hand className="h-4 w-4 animate-bounce" />
            {t.tableRequests}:
          </span>
          {openTableRequests.map((req) => (
            <button
              key={req.id}
              type="button"
              onClick={() => syncService.resolveTableRequest(req.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
              title="Tap to mark done"
            >
              Table {req.tableNumber}: {REQ_LABELS[req.type]} · Done ✓
            </button>
          ))}
        </div>
      )}

      {/* Cashier POS Top Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-[#141922] p-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            Cashier Billing &amp; Floor Desk
            {newOrders.length > 0 && (
              <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-xs font-extrabold text-white animate-pulse tabular-nums">
                {newOrders.length} NEW
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-400">
            Open table bills, live floor heatmap, tip jar, split UPI QR, Cash &amp; Card EDC push
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('board')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              activeTab === 'board'
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {t.liveOrders}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('floor')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              activeTab === 'floor'
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Floor Map
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              activeTab === 'sales'
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            {t.dailySales}
          </button>
        </div>
      </div>

      {activeTab === 'floor' ? (
        /* TABLE OCCUPANCY HEATMAP */
        <div className="no-print mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Free
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Ordering / Eating
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Bill Requested
            </span>
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Needs Cleaning
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {tableHeatmap.map((cell) => {
              const cls =
                cell.status === 'BILL'
                  ? 'border-rose-500/60 bg-rose-950/40 text-rose-200'
                  : cell.status === 'CLEAN'
                    ? 'border-sky-500/60 bg-sky-950/40 text-sky-200'
                    : cell.status === 'OCCUPIED'
                      ? 'border-amber-500/60 bg-amber-950/35 text-amber-200'
                      : 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200';
              const label =
                cell.status === 'BILL'
                  ? 'Bill Requested'
                  : cell.status === 'CLEAN'
                    ? 'Needs Cleaning'
                    : cell.status === 'OCCUPIED'
                      ? `${cell.activeCount} Round${cell.activeCount === 1 ? '' : 's'} Active`
                      : 'Free Table';

              return (
                <button
                  key={cell.tableNum}
                  type="button"
                  onClick={() => {
                    if (cell.openBillForTable) openPayModal(cell.openBillForTable);
                  }}
                  className={`rounded-2xl border-2 p-4 text-left transition-transform hover:-translate-y-0.5 cursor-pointer ${cls}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-black tabular-nums">T{cell.tableNum}</span>
                    {cell.openBillForTable && (
                      <span className="rounded-full bg-black/40 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                        {formatINRShort(cell.openBillForTable.grandTotal)}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-semibold">{label}</p>
                  <p className="mt-0.5 text-[10px] opacity-75">
                    {cell.openBillForTable ? 'Tap to settle bill →' : 'Available'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : activeTab === 'board' ? (
        <>
          <div className="no-print mt-3 grid grid-cols-4 gap-1.5 lg:hidden">
            {(
              [
                { id: 'NEW', label: `New (${newOrders.length})` },
                { id: 'IN_PROCESS', label: `Prep (${inProcessOrders.length})` },
                { id: 'COMPLETED', label: `Ready (${completedOrders.length})` },
                { id: 'BILLS', label: `Bills (${openBills.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileCol(tab.id)}
                className={`rounded-xl py-2 text-[11px] font-bold cursor-pointer ${
                  mobileCol === tab.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#141922] text-slate-300 border border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="no-print mt-4 grid grid-cols-1 gap-4 lg:grid-cols-4">
            {/* Column 1: New Orders */}
            <div className={`${mobileCol === 'NEW' ? 'block' : 'hidden'} lg:block space-y-3`}>
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-rose-400">
                1. New Orders ({newOrders.length})
              </h2>
              {newOrders.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                  No new orders waiting
                </div>
              )}
              {newOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-rose-500/40 bg-[#141922] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-bold text-rose-300 tabular-nums">
                      Table {order.tableNumber} · R{order.roundNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => setKotOrder(order)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:border-amber-500 cursor-pointer"
                    >
                      <Printer className="h-3 w-3" />
                      KOT
                    </button>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-200">
                    {order.items.map((item, idx) => (
                      <li key={idx}>
                        <div className="flex justify-between font-medium">
                          <span>
                            {item.quantity}× {item.name}
                          </span>
                          <span className="tabular-nums text-slate-400">
                            {formatINRShort(item.lineTotal)}
                          </span>
                        </div>
                        {item.selectedCustomizations.length > 0 && (
                          <p className="text-[10px] text-amber-300/80">
                            + {item.selectedCustomizations.map((c) => c.label).join(', ')}
                          </p>
                        )}
                        {item.note && (
                          <p className="text-[10px] italic text-slate-400">Note: {item.note}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => syncService.updateOrderStatus(order.id, 'IN_PROCESS')}
                    className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    {t.startPrep}
                  </button>
                </div>
              ))}
            </div>

            {/* Column 2: In Process */}
            <div
              className={`${mobileCol === 'IN_PROCESS' ? 'block' : 'hidden'} lg:block space-y-3`}
            >
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-amber-400">
                2. In Process ({inProcessOrders.length})
              </h2>
              {inProcessOrders.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                  Kitchen idle
                </div>
              )}
              {inProcessOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-amber-500/40 bg-[#141922] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300 tabular-nums">
                      Table {order.tableNumber} · R{order.roundNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setKotOrder(order)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-amber-300 cursor-pointer"
                        title="Print KOT"
                      >
                        <Printer className="h-3 w-3" />
                      </button>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums">
                        <Clock className="h-3 w-3" />
                        {formatElapsed(order.startedAt ?? order.createdAt, now)}
                      </span>
                    </div>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-200">
                    {order.items.map((item, idx) => (
                      <li key={idx}>
                        {item.quantity}× {item.name}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => syncService.updateOrderStatus(order.id, 'COMPLETED')}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    {t.markCompleted}
                  </button>
                </div>
              ))}
            </div>

            {/* Column 3: Completed / Ready */}
            <div className={`${mobileCol === 'COMPLETED' ? 'block' : 'hidden'} lg:block space-y-3`}>
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-emerald-400">
                3. Completed / Ready ({completedOrders.length})
              </h2>
              {completedOrders.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                  No orders awaiting pickup
                </div>
              )}
              {completedOrders.map((order) => {
                const isSnoozed = Boolean(order.snoozedUntil && order.snoozedUntil > now);
                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-emerald-500/35 bg-[#141922] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white tabular-nums">
                        Table {order.tableNumber} · R{order.roundNumber}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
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
                            : 'Buzzing...'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Ready at {formatTime(order.completedAt ?? order.createdAt)}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Column 4: Open Table Bills */}
            <div className={`${mobileCol === 'BILLS' ? 'block' : 'hidden'} lg:block space-y-3`}>
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-sky-400">
                4. Open Table Bills ({openBills.length})
              </h2>
              {openBills.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                  No open table bills
                </div>
              )}
              {openBills.map((bill) => (
                <div
                  key={bill.id}
                  className="rounded-2xl border border-sky-500/35 bg-[#141922] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white tabular-nums">
                      Table {bill.tableNumber}
                    </span>
                    <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                      {bill.paymentMethod}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {bill.invoiceNumber} · {bill.orderIds.length} Round
                    {bill.orderIds.length > 1 ? 's' : ''}
                    {(bill.tipAmount ?? 0) > 0 ? ` · +₹${bill.tipAmount} tip` : ''}
                  </p>
                  <div className="flex items-center justify-between text-sm font-bold text-amber-400 tabular-nums">
                    <span>Grand Total</span>
                    <span>{formatINR(bill.grandTotal)}</span>
                  </div>
                  <div className="flex gap-1.5">
                    {(['UPI', 'CASH', 'CARD'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => syncService.setBillPaymentMethod(bill.id, m)}
                        className={`flex-1 rounded-lg py-1 text-[10px] font-bold border cursor-pointer ${
                          bill.paymentMethod === m
                            ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => openPayModal(bill)}
                    className="w-full rounded-xl bg-sky-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer"
                  >
                    {t.payNow} ({bill.paymentMethod})
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="no-print mt-4 space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Total Revenue</p>
              <p className="mt-1 text-2xl font-bold text-amber-400 tabular-nums">
                {formatINR(salesStats.revenue)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{salesStats.count} closed bills</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Staff Tips</p>
              <p className="mt-1 text-2xl font-bold text-rose-400 tabular-nums">
                {formatINR(salesStats.tips)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">UPI Collections</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">
                {formatINR(salesStats.upi)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Cash Collections</p>
              <p className="mt-1 text-2xl font-bold text-sky-400 tabular-nums">
                {formatINR(salesStats.cash)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#141922] p-4">
              <p className="text-xs text-slate-400">Card Collections</p>
              <p className="mt-1 text-2xl font-bold text-purple-400 tabular-nums">
                {formatINR(salesStats.card)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#141922] overflow-hidden">
            <div className="border-b border-slate-800 px-4 py-3">
              <h3 className="text-sm font-semibold text-white">Closed Bills History</h3>
            </div>
            {paidBills.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No settled bills yet today.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Invoice</th>
                      <th className="px-4 py-2.5">Table</th>
                      <th className="px-4 py-2.5">Method</th>
                      <th className="px-4 py-2.5">Paid At</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                      <th className="px-4 py-2.5 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {paidBills.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-white tabular-nums">
                          {b.invoiceNumber}
                        </td>
                        <td className="px-4 py-3 text-slate-300 tabular-nums">T{b.tableNumber}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            {b.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400">
                          {formatTime(b.paidAt ?? b.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-white tabular-nums">
                          {formatINR(b.grandTotal)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openPayModal(b, b.paymentMethod)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-500 cursor-pointer"
                          >
                            <Receipt className="h-3 w-3" />
                            View / Reprint
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* KOT Thermal Modal */}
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
                <p className="font-black text-sm">*** KOT ***</p>
                <p className="font-bold">
                  TABLE {kotOrder.tableNumber} · ROUND {kotOrder.roundNumber}
                </p>
                <p className="text-[10px]">{formatDateTime(kotOrder.createdAt)}</p>
              </div>
              <div className="space-y-1.5 py-1">
                {kotOrder.items.map((item, idx) => (
                  <div key={idx}>
                    <p className="font-bold">
                      {item.quantity} × {item.name}
                    </p>
                    {item.selectedCustomizations.length > 0 && (
                      <p className="text-[10px] pl-3">
                        + {item.selectedCustomizations.map((c) => c.label).join(', ')}
                      </p>
                    )}
                    {item.note && <p className="text-[10px] pl-3 italic">NOTE: {item.note}</p>}
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={handlePrint}
              className="no-print w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print KOT
            </button>
          </div>
        </div>
      )}

      {/* Smart Pay Now Modal */}
      {selectedBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5">
          <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-800 bg-[#141922] shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Bill · Table {selectedBill.tableNumber}
                </h2>
                <p className="text-xs text-slate-400 tabular-nums">
                  {selectedBill.invoiceNumber} ·{' '}
                  {selectedBill.status === 'PAID' ? 'SETTLED' : 'OPEN'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBillId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedBill.status === 'OPEN' && (
              <div className="no-print grid grid-cols-3 gap-2 border-b border-slate-800 bg-[#0C0F14] p-3">
                {(
                  [
                    { id: 'UPI', label: 'UPI QR', icon: Smartphone },
                    { id: 'CASH', label: 'Cash Bill', icon: Banknote },
                    { id: 'CARD', label: 'Card Terminal', icon: CreditCard },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSwitchPayMethod(m.id)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold border transition-colors cursor-pointer ${
                        activePayMethod === m.id
                          ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                          : 'border-slate-700 bg-[#141922] text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Thermal 80mm Receipt */}
              <div className="thermal-receipt rounded-2xl border border-slate-700 bg-white p-4 text-slate-950 font-mono text-[11px] space-y-2.5">
                <div className="text-center border-b border-dashed border-slate-400 pb-2">
                  <p className="text-sm font-extrabold uppercase">{state.settings.name}</p>
                  <p className="text-[10px] text-slate-600">{state.settings.address}</p>
                  {state.settings.gstin && (
                    <p className="text-[10px] text-slate-700">GSTIN: {state.settings.gstin}</p>
                  )}
                </div>
                <div className="flex justify-between text-[10px]">
                  <span>Inv: {selectedBill.invoiceNumber}</span>
                  <span>Table: {selectedBill.tableNumber}</span>
                </div>
                <p className="text-[10px] text-slate-600">
                  {formatDateTime(selectedBill.paidAt ?? selectedBill.createdAt)}
                </p>

                <div className="border-t border-b border-dashed border-slate-400 py-2 space-y-1">
                  {selectedBill.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span className="truncate">
                        {item.quantity}x {item.name}
                      </span>
                      <span className="tabular-nums shrink-0">{item.lineTotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 text-[10px]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{selectedBill.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CGST ({selectedBill.gstPercent / 2}%)</span>
                    <span className="tabular-nums">{selectedBill.cgst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST ({selectedBill.gstPercent / 2}%)</span>
                    <span className="tabular-nums">{selectedBill.sgst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Round Off</span>
                    <span className="tabular-nums">{selectedBill.roundOff.toFixed(2)}</span>
                  </div>
                  {(selectedBill.tipAmount ?? 0) > 0 && (
                    <div className="flex justify-between font-bold text-emerald-700">
                      <span>Staff Tip</span>
                      <span className="tabular-nums">+{(selectedBill.tipAmount ?? 0).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-800 pt-1.5 text-sm font-extrabold">
                    <span>TOTAL</span>
                    <span className="tabular-nums">{formatINR(selectedBill.grandTotal)}</span>
                  </div>
                </div>

                <div className="text-center border-t border-dashed border-slate-400 pt-2 text-[10px]">
                  {selectedBill.status === 'PAID' ? (
                    <>
                      <p className="font-bold">PAID VIA {selectedBill.paymentMethod}</p>
                      {selectedBill.rrn && <p>RRN: {selectedBill.rrn}</p>}
                    </>
                  ) : (
                    <p className="font-semibold">Payment Pending — Pay After Dining</p>
                  )}
                  <p className="mt-1">Thank you! Visit again.</p>
                </div>
              </div>

              {/* Right Column: Payment Action Panel + Tip Jar */}
              <div className="no-print flex flex-col justify-between space-y-3">
                {selectedBill.status === 'OPEN' && (
                  <div className="rounded-xl border border-rose-500/30 bg-[#0C0F14] p-2.5 space-y-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-rose-300">
                      <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                      Staff Tip Jar
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {[
                        { label: '₹0', amount: 0 },
                        { label: '₹20', amount: 20 },
                        { label: '₹50', amount: 50 },
                        { label: '₹100', amount: 100 },
                        { label: '5%', amount: Math.round(baseSelectedTotal * 0.05) },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => syncService.setBillTip(selectedBill.id, opt.amount)}
                          className={`rounded-md py-1 text-[10px] font-bold tabular-nums cursor-pointer ${
                            (selectedBill.tipAmount ?? 0) === opt.amount
                              ? 'bg-rose-500 text-white'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedBill.status === 'PAID' ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-950/35 p-6 text-center space-y-3">
                    <CheckCircle2 className="h-12 w-12 text-emerald-400" />
                    <h3 className="text-lg font-bold text-white">Payment Complete!</h3>
                    <p className="text-xs text-emerald-200">
                      Settled via {selectedBill.paymentMethod} ·{' '}
                      {formatINR(selectedBill.grandTotal)}
                    </p>
                    {selectedBill.rrn && (
                      <p className="rounded-lg bg-black/40 px-3 py-1 text-[11px] font-mono text-slate-300">
                        RRN #{selectedBill.rrn}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 justify-center pt-1">
                      <button
                        type="button"
                        onClick={handlePrint}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                      >
                        <Printer className="h-4 w-4" />
                        Print
                      </button>
                      <a
                        href={buildWhatsAppBillUrl(selectedBill, state.settings)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                ) : activePayMethod === 'UPI' ? (
                  <div className="space-y-3 text-center">
                    <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-[#0C0F14] px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-slate-300 font-semibold">
                        <Users className="h-3.5 w-3.5 text-amber-400" />
                        Split Bill
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 6].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setSplitCount(n)}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                              splitCount === n
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {n === 1 ? 'Full' : `${n}×`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mx-auto inline-block rounded-2xl bg-white p-3 shadow-lg">
                      <QRCodeSVG value={upiUri} size={148} level="M" />
                    </div>
                    <p className="text-xs font-bold text-amber-300 tabular-nums">
                      {splitCount > 1
                        ? `Each of ${splitCount} guests pays ${formatINR(perPersonAmount)}`
                        : `Scan to pay exact ${formatINR(selectedBill.grandTotal)}`}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await safeCopyText(upiUri);
                          if (ok) {
                            setCopiedUpi(true);
                            window.setTimeout(() => setCopiedUpi(false), 1800);
                          }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedUpi ? 'Copied!' : 'Copy UPI'}
                      </button>
                      <a
                        href={buildWhatsAppBillUrl(selectedBill, state.settings)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-300"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                      <a
                        href={upiUri}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-amber-300"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        App
                      </a>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handlePrint}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Printer className="h-4 w-4" />
                        Print Bill
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmUpiPaid}
                        className="rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        Confirm UPI Paid
                      </button>
                    </div>
                  </div>
                ) : activePayMethod === 'CASH' ? (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300">
                        Cash Received (₹)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={cashInput}
                        onChange={(e) => setCashInput(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#0C0F14] px-3.5 py-2.5 text-lg font-bold text-white tabular-nums focus:border-amber-500 focus:outline-none"
                      />
                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {[
                          selectedBill.grandTotal,
                          Math.ceil(selectedBill.grandTotal / 100) * 100,
                          500,
                          2000,
                        ].map((amt, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setCashInput(String(amt))}
                            className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-[11px] font-bold text-slate-200 tabular-nums cursor-pointer"
                          >
                            ₹{amt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-[#0C0F14] p-3.5 flex items-center justify-between">
                      <span className="text-xs text-slate-400">Change to Return</span>
                      <span className="text-xl font-bold text-emerald-400 tabular-nums">
                        {formatINR(changeToReturn)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handlePrint}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-bold text-white cursor-pointer"
                      >
                        <Printer className="h-4 w-4" />
                        Print / PDF
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmCashPaid}
                        className="rounded-xl bg-emerald-500 py-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        Mark Cash Paid
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-2xl border border-sky-500/35 bg-[#0C0F14] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                        Paired EDC Terminal
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('/terminal')}
                        className="text-[11px] font-semibold text-amber-300 hover:underline cursor-pointer"
                      >
                        Open Terminal View ↗
                      </button>
                    </div>

                    <div className="text-center py-3">
                      {!terminalReq || terminalReq.status === 'SENDING' ? (
                        <>
                          <RefreshCw className="mx-auto h-10 w-10 text-sky-400 animate-spin mb-2" />
                          <p className="text-sm font-bold text-white">
                            Sending {formatINR(selectedBill.grandTotal)} to Terminal...
                          </p>
                        </>
                      ) : terminalReq.status === 'WAITING_FOR_CARD' ? (
                        <>
                          <CreditCard className="mx-auto h-10 w-10 text-amber-400 animate-pulse mb-2" />
                          <p className="text-sm font-bold text-white">
                            Waiting for Tap / Insert / Swipe
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Open <strong className="text-sky-300">/terminal</strong> to simulate
                            card tap automatically.
                          </p>
                        </>
                      ) : terminalReq.status === 'AUTHORIZING' ? (
                        <>
                          <RefreshCw className="mx-auto h-10 w-10 text-emerald-400 animate-spin mb-2" />
                          <p className="text-sm font-bold text-white">Authorizing with Bank...</p>
                        </>
                      ) : terminalReq.status === 'DECLINED' ? (
                        <>
                          <XCircle className="mx-auto h-10 w-10 text-rose-400 mb-2" />
                          <p className="text-sm font-bold text-rose-300">
                            Declined — {terminalReq.declineReason}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              void cardTerminalAdapter.pushPayment(selectedBill, state.settings.name)
                            }
                            className="mt-3 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                          >
                            Retry Card Push
                          </button>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400 mb-2" />
                          <p className="text-sm font-bold text-emerald-300">Approved!</p>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
