import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChefHat,
  CreditCard,
  Crown,
  Globe,
  Tablet,
  UtensilsCrossed,
  WifiOff,
} from 'lucide-react';
import { BRAND_ACCENT_HEX, type AppState, type Language } from './types';
import { syncService } from './services/syncService';
import { LandingView } from './components/LandingView';
import { CustomerMenuView } from './components/CustomerMenuView';
import { KitchenView } from './components/KitchenView';
import { CashierView } from './components/CashierView';
import { CardTerminalView } from './components/CardTerminalView';
import { AdminView } from './components/AdminView';

function parseLocation() {
  const path = window.location.pathname || '/';
  const params = new URLSearchParams(window.location.search);
  const rawTable = Number.parseInt(params.get('table') ?? '1', 10);
  const tableNumber = Number.isFinite(rawTable) && rawTable >= 1 ? Math.min(100, rawTable) : 1;
  return { path, tableNumber };
}

type LockedRole = 'customer' | 'kitchen' | 'cashier' | 'owner' | 'terminal' | null;

function getLockedRole(): LockedRole {
  const raw = (import.meta.env.VITE_APP_ROLE as string | undefined)?.trim().toLowerCase();
  if (
    raw === 'customer' ||
    raw === 'kitchen' ||
    raw === 'cashier' ||
    raw === 'owner' ||
    raw === 'terminal'
  ) {
    return raw;
  }
  return null;
}

const LANG_ORDER: Language[] = ['en', 'hinglish', 'hi'];
const LANG_LABEL: Record<Language, string> = {
  en: 'EN',
  hinglish: 'HING',
  hi: 'हि',
};

export function App() {
  const [state, setState] = useState<AppState>(() => syncService.getState());
  const [route, setRoute] = useState(() => parseLocation());
  const [lang, setLang] = useState<Language>('en');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const syncMode = syncService.getMode();
  const lockedRole = getLockedRole();

  useEffect(() => {
    const unsubscribe = syncService.subscribe((next) => setState(next));
    const onPopState = () => setRoute(parseLocation());
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('popstate', onPopState);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      unsubscribe();
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const navigate = (to: string) => {
    if (lockedRole) return;
    try {
      window.history.pushState({}, '', to);
      setRoute(parseLocation());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.location.href = to;
    }
  };

  const cycleLang = () => {
    const idx = LANG_ORDER.indexOf(lang);
    setLang(LANG_ORDER[(idx + 1) % LANG_ORDER.length]);
  };

  const activeOrdersCount = state.orders.filter(
    (o) => o.status === 'NEW' || o.status === 'IN_PROCESS'
  ).length;
  const openBillsCount = state.bills.filter((b) => b.status === 'OPEN' && b.billRequested).length;
  const activeBranch =
    state.settings.branches.find((b) => b.id === state.settings.activeBranchId) ??
    state.settings.branches[0];
  const accentHex = BRAND_ACCENT_HEX[state.settings.brandAccent] ?? '#F59E0B';

  const isMenu = lockedRole ? lockedRole === 'customer' : route.path.startsWith('/menu');
  const isKitchen = lockedRole ? lockedRole === 'kitchen' : route.path.startsWith('/kitchen');
  const isCashier = lockedRole ? lockedRole === 'cashier' : route.path.startsWith('/cashier');
  const isOwner = lockedRole
    ? lockedRole === 'owner'
    : route.path.startsWith('/owner') || route.path.startsWith('/admin');
  const isTerminal = lockedRole ? lockedRole === 'terminal' : route.path.startsWith('/terminal');
  const isPortal = !lockedRole && !isMenu && !isKitchen && !isCashier && !isOwner && !isTerminal;

  const roleHeader = isMenu
    ? {
        title: state.settings.name,
        subtitle: `Table ${route.tableNumber} · Guest Menu`,
        icon: UtensilsCrossed,
        bg: 'border-b border-slate-800/90 bg-[#0C0F14]/95',
        badgeBg: accentHex,
        badgeText: 'text-slate-950',
      }
    : isKitchen
      ? {
          title: 'Dine3D Kitchen KDS',
          subtitle: activeBranch ? activeBranch.name : 'Chef Station',
          icon: ChefHat,
          bg: 'border-b border-orange-500/35 bg-[#1a110b]/95',
          badgeBg: '#F97316',
          badgeText: 'text-slate-950',
        }
      : isCashier
        ? {
            title: 'Dine3D Cashier POS',
            subtitle: activeBranch ? activeBranch.name : 'Billing & Floor Desk',
            icon: Tablet,
            bg: 'border-b border-emerald-500/35 bg-[#0b1714]/95',
            badgeBg: '#10B981',
            badgeText: 'text-slate-950',
          }
        : isOwner
          ? {
              title: 'Dine3D Owner HQ',
              subtitle: 'Multi-Branch Executive Portal',
              icon: Crown,
              bg: 'border-b border-violet-500/35 bg-[#130e1c]/95',
              badgeBg: '#8B5CF6',
              badgeText: 'text-white',
            }
          : isTerminal
            ? {
                title: 'Dine3D EDC Terminal',
                subtitle: 'Contactless Payment Reader',
                icon: CreditCard,
                bg: 'border-b border-sky-500/35 bg-[#0b131d]/95',
                badgeBg: '#0EA5E9',
                badgeText: 'text-slate-950',
              }
            : {
                title: 'Dine3D',
                subtitle: 'Demo Hub Portal',
                icon: UtensilsCrossed,
                bg: 'border-b border-slate-800/90 bg-[#0C0F14]/95',
                badgeBg: accentHex,
                badgeText: 'text-slate-950',
              };

  const RoleIcon = roleHeader.icon;

  return (
    <div className="min-h-screen bg-[#0C0F14] text-slate-100">
      <header className={`no-print sticky top-0 z-30 backdrop-blur-md ${roleHeader.bg}`}>
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-md ${roleHeader.badgeText}`}
              style={{ backgroundColor: roleHeader.badgeBg }}
            >
              <RoleIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-extrabold tracking-tight text-white">
                {roleHeader.title}
              </p>
              <p className="truncate text-[10px] font-medium text-slate-400">
                {roleHeader.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/50 bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-bold text-rose-200">
                <WifiOff className="h-3 w-3" />
                Offline Queue
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                syncMode === 'LIVE'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  syncMode === 'LIVE'
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              {syncMode === 'LIVE' ? 'LIVE' : 'DEMO'}
            </span>

            {(isMenu || isCashier || isPortal) && (
              <button
                type="button"
                onClick={cycleLang}
                className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:border-white/40 cursor-pointer"
                title="Switch Language (English / Hinglish / Hindi)"
              >
                <Globe className="h-3 w-3" style={{ color: accentHex }} />
                {LANG_LABEL[lang]}
              </button>
            )}

            {!isPortal && !lockedRole && (
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-white/40 hover:text-white cursor-pointer"
                title="Return to Demo Hub Portal"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Portal</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {isMenu ? (
          <CustomerMenuView state={state} tableNumber={route.tableNumber} lang={lang} />
        ) : isKitchen ? (
          <KitchenView state={state} />
        ) : isCashier ? (
          <CashierView state={state} onNavigate={navigate} lang={lang} />
        ) : isTerminal ? (
          <CardTerminalView state={state} />
        ) : isOwner ? (
          <AdminView state={state} />
        ) : (
          <LandingView
            settings={state.settings}
            syncMode={syncMode}
            activeOrdersCount={activeOrdersCount}
            openBillsCount={openBillsCount}
            onNavigate={navigate}
          />
        )}
      </main>
    </div>
  );
}
