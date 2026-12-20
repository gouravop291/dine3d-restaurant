import { Check, Clock } from 'lucide-react';
import type { Order } from '../types';
import { formatINRShort } from '../utils/format';

interface OrderSuccessOverlayProps {
  order: Order;
  estimatedMinutes: number;
  onTrack: () => void;
  onPlayGame: () => void;
}

/**
 * Instamart-style full-screen vibrant green confirmation overlay
 * with a giant animated white checkmark!
 */
export function OrderSuccessOverlay({
  order,
  estimatedMinutes,
  onTrack,
  onPlayGame,
}: OrderSuccessOverlayProps) {
  return (
    <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-gradient-to-b from-emerald-500 via-emerald-600 to-green-700 p-6 text-center text-white">
      {/* Giant Animated Checkmark Circle */}
      <div className="relative mb-6 flex items-center justify-center">
        <span className="absolute h-44 w-44 rounded-full bg-white/20 animate-ping" />
        <span className="absolute h-36 w-36 rounded-full bg-white/25" />
        <div className="relative flex h-32 w-32 items-center justify-center rounded-full bg-white shadow-2xl">
          <Check className="h-20 w-20 text-emerald-600 stroke-[3.5]" />
        </div>
      </div>

      <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Order Placed!</h1>
      <p className="mt-2 text-sm sm:text-base font-medium text-emerald-50/95">
        Round #{order.roundNumber} sent straight to the kitchen for Table {order.tableNumber}
      </p>

      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-black/20 backdrop-blur-md px-5 py-3 text-sm font-bold">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4" />
          ~{estimatedMinutes} mins
        </span>
        <span className="opacity-50">|</span>
        <span className="tabular-nums">{formatINRShort(order.subtotal)}</span>
        <span className="opacity-50">|</span>
        <span>{order.preferredPayment}</span>
      </div>

      <div className="mt-8 flex w-full max-w-xs flex-col gap-2.5">
        <button
          type="button"
          onClick={onTrack}
          className="w-full rounded-2xl bg-white py-3.5 text-sm font-extrabold text-emerald-700 shadow-xl hover:bg-emerald-50 transition-colors cursor-pointer"
        >
          Track Live Order
        </button>
        <button
          type="button"
          onClick={onPlayGame}
          className="w-full rounded-2xl border-2 border-white/60 bg-white/10 py-3 text-xs font-bold text-white hover:bg-white/20 transition-colors cursor-pointer"
        >
          🎮 Play Burger Catch While Waiting
        </button>
      </div>
    </div>
  );
}
