import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, CreditCard, Radio, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import type { AppState } from '../types';
import { cardTerminalAdapter } from '../services/cardTerminalAdapter';
import { formatINR } from '../utils/format';
import { playTerminalBeep, unlockAudio } from '../utils/audio';

interface CardTerminalViewProps {
  state: AppState;
}

export function CardTerminalView({ state }: CardTerminalViewProps) {
  const req = state.terminalRequest;
  const lastReqIdRef = useRef<string | null>(null);
  const lastStatusRef = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Soft EDC audio beeps on wake / approve / decline
  useEffect(() => {
    if (!req) return;
    if (req.id !== lastReqIdRef.current && req.status === 'WAITING_FOR_CARD') {
      lastReqIdRef.current = req.id;
      if (state.settings.soundEnabled) playTerminalBeep('wake');
    }
    if (req.status !== lastStatusRef.current) {
      lastStatusRef.current = req.status;
      if (state.settings.soundEnabled) {
        if (req.status === 'APPROVED') playTerminalBeep('approve');
        if (req.status === 'DECLINED') playTerminalBeep('decline');
      }
    }
  }, [req, state.settings.soundEnabled]);

  const handleApprove = async () => {
    if (!req || busy) return;
    unlockAudio();
    setBusy(true);
    try {
      await cardTerminalAdapter.simulateTapApprove(req.id);
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    if (!req || busy) return;
    unlockAudio();
    setBusy(true);
    try {
      await cardTerminalAdapter.simulateDecline(req.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md flex-col items-center justify-center px-4 py-8">
      {/* Sleek EDC Swipe Machine Frame */}
      <div className="w-full rounded-[34px] border-2 border-slate-700 bg-gradient-to-b from-[#1a202c] via-[#10141c] to-[#0a0d12] p-5 shadow-2xl">
        {/* Top Hardware Header */}
        <div className="flex items-center justify-between px-2 pb-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-300">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            DINE3D EDC
          </div>
          <span className="rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
            Simulated EDC (Demo Adapter)
          </span>
        </div>

        {/* Display Screen */}
        <div className="rounded-2xl border border-slate-800 bg-[#070a0f] p-5 min-h-[340px] flex flex-col items-center justify-between text-center">
          {!req || req.status === 'CANCELLED' ? (
            <div className="my-auto space-y-3">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 border border-slate-800 text-slate-500">
                <Radio className="h-8 w-8 animate-pulse" />
              </div>
              <h2 className="text-lg font-bold text-white">Idle: Ready for POS Push</h2>
              <p className="text-xs text-slate-400 leading-relaxed max-w-[260px] mx-auto">
                Waiting for the Cashier Tablet to tap <strong className="text-amber-300">Pay Now → Card</strong>.
                This terminal will wake up automatically with the exact ₹ amount.
              </p>
            </div>
          ) : (
            <>
              <div className="w-full border-b border-slate-800 pb-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {req.merchantName}
                </p>
                <p className="mt-0.5 text-xs text-amber-300 font-bold tabular-nums">
                  Table {req.tableNumber} · {req.invoiceNumber}
                </p>
                <p className="mt-2 text-4xl font-extrabold text-white tabular-nums">
                  {formatINR(req.amount)}
                </p>
              </div>

              {req.status === 'SENDING' || req.status === 'AUTHORIZING' ? (
                <div className="my-auto py-6 space-y-3">
                  <RefreshCw className="mx-auto h-12 w-12 text-sky-400 animate-spin" />
                  <p className="text-sm font-bold text-white">
                    {req.status === 'SENDING'
                      ? 'Receiving amount from POS...'
                      : 'Authorizing with issuing bank...'}
                  </p>
                </div>
              ) : req.status === 'WAITING_FOR_CARD' ? (
                <div className="my-auto w-full space-y-5 py-4">
                  {/* Interactive Contactless NFC Zone */}
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={busy}
                    className="relative mx-auto flex h-28 w-28 items-center justify-center rounded-full border-2 border-emerald-400/70 bg-emerald-500/15 text-emerald-300 transition-transform active:scale-95 cursor-pointer"
                  >
                    <span className="absolute inset-0 rounded-full border-2 border-emerald-400 animate-nfc-wave" />
                    <CreditCard className="h-11 w-11" />
                  </button>
                  <p className="text-xs font-semibold text-emerald-300">
                    Tap NFC zone or press button below
                  </p>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleApprove}
                      className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                    >
                      Tap / Insert Card (Approve)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDecline}
                      className="w-full rounded-xl border border-rose-500/40 bg-rose-500/15 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/25 transition-colors cursor-pointer"
                    >
                      Simulate Decline
                    </button>
                  </div>
                </div>
              ) : req.status === 'APPROVED' ? (
                <div className="my-auto space-y-2.5 py-4">
                  <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
                  <h3 className="text-xl font-extrabold text-emerald-300">APPROVED</h3>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-[11px] font-mono text-slate-300 space-y-1">
                    <p>
                      {req.cardNetwork ?? 'CARD'} •••• {req.cardLast4 ?? '4242'}
                    </p>
                    <p>RRN: {req.rrn}</p>
                    <p>AUTH: {req.authCode}</p>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Synced automatically to Cashier & Customer Phone.
                  </p>
                </div>
              ) : (
                <div className="my-auto space-y-2.5 py-4">
                  <XCircle className="mx-auto h-14 w-14 text-rose-400" />
                  <h3 className="text-xl font-extrabold text-rose-300">DECLINED</h3>
                  <p className="text-xs text-slate-400">{req.declineReason}</p>
                  <button
                    type="button"
                    onClick={handleApprove}
                    className="mt-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    Retry Tap (Approve)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Decorative Card Slot */}
        <div className="mx-auto mt-5 h-2.5 w-40 rounded-full bg-black border border-slate-800 shadow-inner" />
      </div>
    </div>
  );
}
