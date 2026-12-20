import type { RestaurantSettings, TableBill } from '../types';
import { formatDateTime, formatINR } from './format';

export function buildWhatsAppBillUrl(bill: TableBill, settings: RestaurantSettings): string {
  const lines = [
    `*${settings.name}*`,
    `Invoice: ${bill.invoiceNumber} | Table ${bill.tableNumber}`,
    `Date: ${formatDateTime(bill.paidAt ?? bill.createdAt)}`,
    '----------------------',
    ...bill.items.map(
      (i) => `${i.quantity}x ${i.name} — ₹${i.lineTotal.toFixed(2)}`
    ),
    '----------------------',
    `Subtotal: ${formatINR(bill.subtotal)}`,
    `CGST (${bill.gstPercent / 2}%): ${formatINR(bill.cgst)}`,
    `SGST (${bill.gstPercent / 2}%): ${formatINR(bill.sgst)}`,
    `*Grand Total: ${formatINR(bill.grandTotal)}*`,
    `Status: ${bill.status === 'PAID' ? `PAID via ${bill.paymentMethod}` : 'Payment Pending'}`,
    bill.rrn ? `RRN: ${bill.rrn}` : '',
    '',
    'Thank you for dining with us!',
    settings.googleReviewUrl ? `Rate us on Google: ${settings.googleReviewUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/?text=${encodeURIComponent(lines)}`;
}
