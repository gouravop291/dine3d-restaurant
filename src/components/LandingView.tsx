import {
  ArrowRight,
  ChefHat,
  CreditCard,
  Crown,
  ExternalLink,
  Info,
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
  const activeBranch =
    settings.branches.find((b) => b.id === settings.activeBranchId) ?? settings.branches[0];

  const launchCards = [
    {
      title: 'Customer Table Website',
      subtitle: 'Table 4 · /menu?table=4',
      desc: '3D physics menu, live toppings, Group Table Cart, Voice Ordering, Spin Wheel, Burger Catch game & green checkmark confirmation.',
      path: '/menu?table=4',
      icon: UtensilsCrossed,
      accent: 'from-amber-500/20 to-orange-500/5 border-amber-500/35 hover:border-amber-400',
      iconColor: 'text-amber-400 bg-amber-500/15',
      badge: 'Guest App',
    },
    {
      title: 'Kitchen Display (KDS)',
      subtitle: 'Chef Screen · /kitchen',
      desc: 'Dedicated chef-only website with no prices: New → Cooking → Ready columns, live queue load timer, KOT tickets & Buzz trigger.',
      path: '/kitchen',
      icon: ChefHat,
      accent: 'from-orange-500/20 to-rose-500/5 border-orange-500/35 hover:border-orange-400',
      iconColor: 'text-orange-400 bg-orange-500/15',
      badge: activeOrdersCount > 0 ? `${activeOrdersCount} Cooking` : 'Chef Only',
    },
    {
      title: 'Cashier POS Website',
      subtitle: 'Front Desk · /cashier',
      desc: 'Live Table Occupancy Heatmap (1–12), waiter call alerts, Tip Jar, Split Bill UPI QR, Cash thermal receipt & WhatsApp bills.',
      path: '/cashier',
      icon: Tablet,
      accent: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/35 hover:border-emerald-400',
      iconColor: 'text-emerald-400 bg-emerald-500/15',
      badge: `${openBillsCount} Open Bills`,
    },
    {
      title: 'Owner HQ Website',
      subtitle: 'Executive Portal · /owner',
      desc: 'Multi-branch switcher, white-label brand accent colors, analytics & bestsellers, staff PINs, menu editor & printable QR sheets.',
      path: '/owner',
      icon: Crown,
      accent: 'from-violet-500/20 to-fuchsia-500/5 border-violet-500/35 hover:border-violet-400',
      iconColor: 'text-violet-400 bg-violet-500/15',
      badge: 'PIN: 1234',
    },
    {
      title: 'Card Terminal (EDC)',
      subtitle: 'Paired Reader · /terminal',
      desc: 'Standalone contactless tap/swipe reader that wakes up automatically whenever Cashier sends a Card bill.',
      path: '/terminal',
      icon: CreditCard,
      accent: 'from-sky-500/20 to-indigo-500/5 border-sky-500/35 hover:border-sky-400',
      iconColor: 'text-sky-400 bg-sky-500/15',
      badge: 'Auto-Connect',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      {/* Hero */}
      <div className="text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          {syncMode === 'LIVE' ? 'Live Firebase Multi-Device Sync' : 'Zero-Setup Demo Hub · 5 Separate Websites'}
        </div>
        <h1 className="mt-4 text-3xl sm:text-5xl font-bold tracking-tight text-white">
          {settings.name}
        </h1>
        {activeBranch && (
          <p className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
            {activeBranch.name} · {activeBranch.city}
          </p>
        )}
        <p className="mx-auto mt-3 max-w-2xl text-sm sm:text-base text-slate-400">
          Each role opens as its own dedicated website with separate branding and no mixed staff/guest
          tabs. Open them side by side in different tabs or phones to test real-time sync.
        </p>
      </div>

      {/* 5 Separate Website Cards */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {launchCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.path}
              className={`group flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 text-left transition-all duration-200 hover:-translate-y-0.5 ${card.accent}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconColor}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-black/40 border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 tabular-nums">
                    {card.badge}
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-bold text-white">{card.title}</h2>
                <p className="text-[11px] font-mono text-slate-400">{card.subtitle}</p>
                <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">{card.desc}</p>
              </div>
              <div className="mt-5 flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate(card.path)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  Launch Website
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
                <a
                  href={card.path}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/30 px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:border-white/40"
                  title="Open as separate browser tab"
                >
                  New Tab
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Demo Tip */}
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#141922] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Info className="h-4 w-4" />
          </div>
          <div className="space-y-1.5 text-xs sm:text-sm text-slate-300">
            <h3 className="font-semibold text-white">Try the Full Separate-Site Flow</h3>
            <p className="text-slate-400 leading-relaxed">
              1) Place an order on <strong className="text-amber-300">/menu?table=4</strong> to see
              the vibrant green Instamart-style checkmark screen. 2) Start &amp; mark it ready on{' '}
              <strong className="text-orange-300">/kitchen</strong> (no prices shown to chefs). 3)
              Watch the live table heatmap, waiter calls &amp; split billing on{' '}
              <strong className="text-emerald-300">/cashier</strong>, and tap Card to wake{' '}
              <strong className="text-sky-300">/terminal</strong>. 4) Switch branches &amp; brand
              theme colors on <strong className="text-violet-300">/owner</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
