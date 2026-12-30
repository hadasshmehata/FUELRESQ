import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Fuel, Globe, Play, ArrowLeft, Wifi, WifiOff, UserCircle2, ChevronRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../../data/demoData';
import { LangCode } from '../../i18n/translations';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { AuroraBackdrop } from '../ui/AuroraBackdrop';
import { AiSupportWidget } from '../ai/AiSupportWidget';

export function PageShell({
  children,
  crumbs,
  backTo = '/',
  backLabel = 'Back to Home',
  hideBack = false,
}: {
  children: ReactNode;
  crumbs?: { label: string; to?: string }[];
  backTo?: string;
  backLabel?: string;
  hideBack?: boolean;
}) {
  const { lang, setLang, t, setShowIntro, customerSession, setCustomerSession } = useApp();
  const online = useNetworkStatus();

  return (
    <div className="relative min-h-screen bg-[#030712] fr-horizon-glow text-slate-50 flex flex-col overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 fr-cockpit-grid z-0" />
      <AuroraBackdrop />
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#030712]/80 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl fr-glass-active flex items-center justify-center text-cyan-300 group-hover:scale-105 transition-transform">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold tracking-tight text-white text-lg">
                FUEL<span className="text-cyan-400">RESQ</span>
              </span>
              <span className="hidden sm:inline-block ml-2.5 text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-400/25">
                Prototype
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border ${
                online
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-400/20'
                  : 'bg-amber-500/10 text-amber-300 border-amber-400/25'
              }`}
            >
              {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {online ? t.onlineLabel : t.offlineLabel}
            </span>

            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200"
            >
              <UserCircle2 className="w-3.5 h-3.5 text-cyan-300" />
              <span className="hidden sm:inline">{t.tabProfile}</span>
            </Link>

            {customerSession ? (
              <button
                onClick={() => setCustomerSession(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200"
              >
                <span className="hidden md:inline text-cyan-300">{customerSession.email}</span>
                <span>Sign Out</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/35 text-xs font-semibold text-cyan-200"
              >
                Sign In
              </Link>
            )}

            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
              <Globe className="w-3.5 h-3.5 text-cyan-300" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as LangCode)}
                className="bg-transparent text-xs text-slate-200 focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-navy-900">
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setShowIntro(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300"
            >
              <Play className="w-3 h-3 text-cyan-300" />
              {t.replayIntro}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        {!online && (
          <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 flex items-center gap-2.5">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              You are offline. Requests cannot be dispatched until connectivity returns. Official
              emergency helpline: <strong>112</strong>.
            </span>
          </div>
        )}

        {(!hideBack || (crumbs && crumbs.length > 0)) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {!hideBack && (
                <Link
                  to={backTo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-cyan-300" />
                  {backLabel}
                </Link>
              )}
              {crumbs && crumbs.length > 0 && (
                <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-400">
                  {crumbs.map((c, idx) => (
                    <span key={c.label} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-600" />}
                      {c.to ? (
                        <Link to={c.to} className="hover:text-cyan-300 transition-colors">
                          {c.label}
                        </Link>
                      ) : (
                        <span className="text-slate-200 font-medium">{c.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
              )}
            </div>
          </div>
        )}

        {children}
      </main>

      <footer className="relative z-10 border-t border-white/10 py-4 px-4 sm:px-6 text-center text-[11px] text-slate-400">
        FUELRESQ Prototype · All providers are <strong className="text-amber-300">DEMO</strong> and
        payments are <strong className="text-amber-300">SIMULATED</strong>. Real fuel delivery
        remains disabled pending PESO & regulatory authorization.
      </footer>
      <AiSupportWidget />
    </div>
  );
}
