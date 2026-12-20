import { useEffect, useState } from 'react';
import { CreditCard, Globe, Home, QrCode, Tablet, UtensilsCrossed } from 'lucide-react';
import type { AppState, Language } from './types';
import { syncService } from './services/syncService';
import { LandingView } from './components/LandingView';
import { CustomerMenuView } from './components/CustomerMenuView';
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
  const syncMode = syncService.getMode();

  useEffect(() => {
    const unsubscribe = syncService.subscribe((next) => setState(next));
    const onPopState = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPopState);
    return () => {
      unsubscribe();
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const navigate = (to: string) => {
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
  const openBillsCount = state.bills.filter((b) => b.status === 'OPEN').length;
  const openRequestsCount = state.tableRequests.filter((r) => r.status === 'OPEN').length;

  const isActive = (prefix: string) =>
    prefix === '/' ? route.path === '/' : route.path.startsWith(prefix);

  return (
    <div className="min-h-screen bg-[#0C0F14] text-slate-100">
      <header className="no-print sticky top-0 z-30 border-b border-slate-800/90 bg-[#0C0F14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-black text-sm">
                3D
              </span>
              <span className="hidden sm:inline text-sm font-extrabold tracking-tight text-white">
                Dine3D
              </span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide shrink-0 ${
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

            <button
              type="button"
              onClick={cycleLang}
              className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-slate-200 hover:border-amber-500 cursor-pointer"
              title="Switch Language (English / Hinglish / Hindi)"
            >
              <Globe className="h-3 w-3 text-amber-400" />
              {LANG_LABEL[lang]}
            </button>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {[
              { path: '/', label: 'Home', icon: Home },
              { path: '/menu?table=4', label: 'Table 4', icon: UtensilsCrossed },
              {
                path: '/cashier',
                label:
                  activeOrdersCount + openRequestsCount > 0
                    ? `Cashier (${activeOrdersCount + openRequestsCount})`
                    : 'Cashier',
                icon: Tablet,
              },
              { path: '/terminal', label: 'Terminal', icon: CreditCard },
              { path: '/admin', label: 'Admin', icon: QrCode },
            ].map((item) => {
              const Icon = item.icon;
              const matchPrefix = item.path.split('?')[0];
              const active = isActive(matchPrefix);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main>
        {route.path.startsWith('/menu') ? (
          <CustomerMenuView state={state} tableNumber={route.tableNumber} lang={lang} />
        ) : route.path.startsWith('/cashier') ? (
          <CashierView state={state} onNavigate={navigate} lang={lang} />
        ) : route.path.startsWith('/terminal') ? (
          <CardTerminalView state={state} />
        ) : route.path.startsWith('/admin') ? (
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
