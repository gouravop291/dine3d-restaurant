import { useState } from 'react';
import { Dices, X } from 'lucide-react';
import type { MenuItem } from '../types';
import { formatINRShort } from '../utils/format';

interface SpinWheelModalProps {
  menu: MenuItem[];
  onPickDish: (dish: MenuItem) => void;
  onClose: () => void;
}

export function SpinWheelModal({ menu, onPickDish, onClose }: SpinWheelModalProps) {
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<MenuItem | null>(null);
  const [rotation, setRotation] = useState(0);

  const inStock = menu.filter((m) => m.inStock);

  const handleSpin = () => {
    if (spinning || inStock.length === 0) return;
    setSpinning(true);
    setWinner(null);
    const chosenIdx = Math.floor(Math.random() * inStock.length);
    const deg = 1080 + chosenIdx * (360 / inStock.length) + 25;
    setRotation((r) => r + deg);

    window.setTimeout(() => {
      setSpinning(false);
      setWinner(inStock[chosenIdx]);
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-3xl border border-amber-500/40 bg-[#141922] p-5 text-center space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Dices className="h-5 w-5 text-amber-400" />
            Chef&apos;s Spin Wheel
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mx-auto flex h-48 w-48 items-center justify-center">
          <div
            className="flex h-44 w-44 items-center justify-center rounded-full border-4 border-amber-500 bg-gradient-to-tr from-amber-500/20 via-rose-500/20 to-emerald-500/20 shadow-2xl transition-transform duration-[1500ms] ease-out"
            style={{ transform: `rotate(${rotation}deg)` }}
          >
            <span className="text-6xl select-none">{winner ? winner.emoji : '🍽️'}</span>
          </div>
          <div className="absolute -top-1 text-xl">🔻</div>
        </div>

        {winner ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-3 space-y-2">
            <p className="text-xs font-bold text-emerald-300">Tonight&apos;s Pick!</p>
            <p className="text-base font-extrabold text-white">{winner.name}</p>
            <p className="text-xs text-amber-300 font-semibold tabular-nums">
              {formatINRShort(winner.price)} · {winner.prepMinutes} mins
            </p>
            <button
              type="button"
              onClick={() => onPickDish(winner)}
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              Inspect in 3D & Add →
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="w-full rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            {spinning ? 'Spinning...' : 'Spin to Pick a Dish!'}
          </button>
        )}
      </div>
    </div>
  );
}
