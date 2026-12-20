import {
  ArrowRight,
  CreditCard,
  Info,
  QrCode,
  Sparkles,
  Tablet,
  UtensilsCrossed,
} from 'lucide-react';
import type { RestaurantSettings, SyncMode } from '../types';

interface LandingViewProps {
  settings: RestaurantSettings;
  syncMode: SyncMode;
  activeOrdersCount: number;
  openBillsCount: number;
  onNavigate: (path: string) => void;
}

export function LandingView({
  settings,
  syncMode,
  activeOrdersCount,
  openBillsCount,
  onNavigate,
}: LandingViewProps) {
  const launchCards = [
    {
      title: 'Customer Menu (Table 4)',
      desc: 'Inspect all 8 interactive 3D physics dishes, drop garnishes, customize & place orders.',
      path: '/menu?table=4',
      icon: UtensilsCrossed,
      accent: 'from-amber-500/20 to-orange-500/5 border-amber-500/35 hover:border-amber-400',
      iconColor: 'text-amber-400 bg-amber-500/15',
      badge: '3D Physics',
    },
    {
      title: 'Cashier Tablet',
      desc: 'Live Kanban orders, buzz customer alerts, dynamic UPI QR, thermal Cash bill & Card push.',
      path: '/cashier',
      icon: Tablet,
      accent: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/35 hover:border-emerald-400',
      iconColor: 'text-emerald-400 bg-emerald-500/15',
      badge: activeOrdersCount > 0 ? `${activeOrdersCount} Active` : `${openBillsCount} Open Bills`,
    },
    {
      title: 'Card Terminal (EDC)',
      desc: 'Paired contactless swipe/tap terminal that wakes up automatically on Cashier Card bills.',
      path: '/terminal',
      icon: CreditCard,
      accent: 'from-sky-500/20 to-indigo-500/5 border-sky-500/35 hover:border-sky-400',
      iconColor: 'text-sky-400 bg-sky-500/15',
      badge: 'Auto-Connect',
    },
    {
      title: 'Admin, Menu & Table QR',
      desc: 'PIN-protected restaurant settings, GST/UPI config, menu editor & printable QR stickers.',
      path: '/admin',
      icon: QrCode,
      accent: 'from-rose-500/20 to-pink-500/5 border-rose-500/35 hover:border-rose-400',
      iconColor: 'text-rose-400 bg-rose-500/15',
      badge: 'PIN: 1234',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      {/* Hero */}
      <div className="text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          {syncMode === 'LIVE' ? 'Live Firebase Multi-Device Sync' : 'Zero-Setup Instant Demo Sync'}
        </div>
        <h1 className="mt-4 text-3xl sm:text-5xl font-bold tracking-tight text-white">
          {settings.name}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm sm:text-base text-slate-400">
          {settings.tagline}. Scan a table QR code, spin and wobble handcrafted 3D dishes with real
          gravity physics, receive a buzzing/snoozable pickup alert, and settle via UPI QR, thermal
          Cash receipt, or auto-pushed Card terminal.
        </p>
      </div>

      {/* 4 Launch Cards */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {launchCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.path}
              type="button"
              onClick={() => onNavigate(card.path)}
              className={`group flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${card.accent}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconColor}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-black/40 border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 tabular-nums">
                    {card.badge}
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-semibold text-white group-hover:text-amber-200 transition-colors">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                Launch now
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Guided Demo Tip */}
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#141922] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Info className="h-4 w-4" />
          </div>
          <div className="space-y-2 text-sm text-slate-300">
            <h3 className="font-semibold text-white">Guided Side-by-Side Demo</h3>
            <p className="text-slate-400 leading-relaxed">
              Open <strong className="text-slate-200">/menu?table=4</strong>,{' '}
              <strong className="text-slate-200">/cashier</strong>, and{' '}
              <strong className="text-slate-200">/terminal</strong> in separate browser tabs (or
              use the quick switcher bar above). Place an order from Table 4, start & complete it on
              the Cashier Tablet to watch the live{' '}
              <span className="text-emerald-300 font-medium">Buzz & Snooze</span> alert fire, then
              tap <span className="text-amber-300 font-medium">Pay Now → Card</span> to watch the
              paired EDC terminal wake up automatically with the exact ₹ total.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href="/menu?table=4"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-300 hover:border-amber-500/50"
              >
                Open Table 4 in New Tab ↗
              </a>
              <a
                href="/cashier"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:border-emerald-500/50"
              >
                Open Cashier in New Tab ↗
              </a>
              <a
                href="/terminal"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/50"
              >
                Open Card Terminal in New Tab ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
