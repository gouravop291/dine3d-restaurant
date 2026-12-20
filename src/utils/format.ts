import type { AppState, OrderItemSnapshot, RestaurantSettings, TableBill } from '../types';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatINRShort(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(safe) ? 0 : 2,
  }).format(safe);
}

export function formatTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(timestamp));
  } catch {
    return '--:--';
  }
}

export function formatDateTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function formatElapsed(startedAt: number, now: number): string {
  const totalSec = Math.max(0, Math.floor((now - startedAt) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface BillTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  gstPercent: number;
  cgst: number;
  sgst: number;
  rawTotal: number;
  roundOff: number;
  grandTotal: number;
}

export function calculateBillTotals(
  items: OrderItemSnapshot[],
  gstPercent: number,
  discountAmount = 0
): BillTotals {
  const safeGst = Math.max(0, Math.min(28, Number.isFinite(gstPercent) ? gstPercent : 5));
  const subtotal = Number(items.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2));
  const safeDiscount = Math.max(0, Math.min(subtotal, Number.isFinite(discountAmount) ? discountAmount : 0));
  const taxableAmount = Number((subtotal - safeDiscount).toFixed(2));
  const halfRate = safeGst / 2 / 100;
  const cgst = Number((taxableAmount * halfRate).toFixed(2));
  const sgst = Number((taxableAmount * halfRate).toFixed(2));
  const rawTotal = Number((taxableAmount + cgst + sgst).toFixed(2));
  const grandTotal = Math.round(rawTotal);
  const roundOff = Number((grandTotal - rawTotal).toFixed(2));
  return {
    subtotal,
    discountAmount: safeDiscount,
    taxableAmount,
    gstPercent: safeGst,
    cgst,
    sgst,
    rawTotal,
    roundOff,
    grandTotal,
  };
}

export function buildUpiUri(params: {
  settings: RestaurantSettings;
  tableNumber: number;
  billId: string;
  amount: number;
}): string {
  const shortId = params.billId.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  const pa = encodeURIComponent(params.settings.merchantUpiId.trim() || 'merchant@upi');
  const pn = encodeURIComponent(params.settings.name.trim() || 'Dine3D Restaurant');
  const am = params.amount.toFixed(2);
  const tn = encodeURIComponent(`TBL${params.tableNumber}-${shortId}`);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function buildZReportText(state: AppState): string {
  const paid = state.bills.filter((b) => b.status === 'PAID');
  const totalSales = paid.reduce((a, b) => a + b.grandTotal, 0);
  const totalGst = paid.reduce((a, b) => a + b.cgst + b.sgst, 0);
  const totalTips = paid.reduce((a, b) => a + (b.tipAmount ?? 0), 0);
  const totalDisc = paid.reduce((a, b) => a + (b.discountAmount ?? 0), 0);
  const upi = paid.filter((b) => b.paymentMethod === 'UPI').reduce((a, b) => a + b.grandTotal, 0);
  const cash = paid.filter((b) => b.paymentMethod === 'CASH').reduce((a, b) => a + b.grandTotal, 0);
  const card = paid.filter((b) => b.paymentMethod === 'CARD').reduce((a, b) => a + b.grandTotal, 0);

  const itemCounts = new Map<string, number>();
  for (const b of paid) {
    for (const item of b.items) {
      itemCounts.set(item.name, (itemCounts.get(item.name) ?? 0) + item.quantity);
    }
  }
  const top5 = Array.from(itemCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, qty], i) => `${i + 1}. ${name} (${qty})`)
    .join('\n');

  return [
    `*${state.settings.name} — Daily Z-Report*`,
    `Generated: ${formatDateTime(Date.now())}`,
    `Paid Bills: ${paid.length}`,
    `Total Sales: ${formatINRShort(totalSales)}`,
    `• UPI: ${formatINRShort(upi)}`,
    `• Cash: ${formatINRShort(cash)}`,
    `• Card: ${formatINRShort(card)}`,
    `GST Collected: ${formatINRShort(totalGst)}`,
    `Discounts: ${formatINRShort(totalDisc)}`,
    `Tip Jar: ${formatINRShort(totalTips)}`,
    '',
    '*Top 5 Dishes:*',
    top5 || 'No sales yet.',
  ].join('\n');
}

export function exportBillsToCsv(bills: TableBill[], restaurantName: string): void {
  const paid = bills.filter((b) => b.status === 'PAID');
  const headers = [
    'Invoice',
    'Date',
    'Table',
    'Payment Method',
    'Subtotal',
    'Discount',
    'Coupon',
    'CGST',
    'SGST',
    'Round Off',
    'Tip',
    'Grand Total',
    'RRN',
  ];
  const rows = paid.map((b) => [
    b.invoiceNumber,
    formatDateTime(b.paidAt ?? b.createdAt).replace(/,/g, ''),
    b.orderType === 'TAKEAWAY' ? b.pickupToken ?? 'PICKUP' : `T${b.tableNumber}`,
    b.paymentMethod,
    b.subtotal.toFixed(2),
    (b.discountAmount ?? 0).toFixed(2),
    b.couponCode ?? '',
    b.cgst.toFixed(2),
    b.sgst.toFixed(2),
    b.roundOff.toFixed(2),
    (b.tipAmount ?? 0).toFixed(2),
    b.grandTotal.toFixed(2),
    b.rrn ?? '',
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-gst-report.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateInvoiceNumber(tableNumber: number): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `D3D-${mm}${dd}-T${tableNumber}-${suffix}`;
}

export function generateMockRrn(): string {
  return Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join('');
}

export function generateMockAuthCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export function safeCopyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      return navigator.clipboard
        .writeText(text)
        .then(() => true)
        .catch(() => false);
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return Promise.resolve(ok);
  } catch {
    return Promise.resolve(false);
  }
}

export async function hashPin(pin: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(pin);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const bytes = Array.from(new Uint8Array(hashBuffer));
      return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }
  return `plain:${pin}`;
}

export async function verifyPin(inputPin: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return inputPin === '1234';
  if (storedHash.startsWith('plain:')) {
    return storedHash === `plain:${inputPin}`;
  }
  const hashed = await hashPin(inputPin);
  if (hashed.startsWith('plain:')) {
    return inputPin === '1234';
  }
  return hashed === storedHash;
}

export function safeStorageGet<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeStorageSet(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / privacy mode errors
  }
}
