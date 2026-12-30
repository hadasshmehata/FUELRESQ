import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Navigation, Wrench, CheckCircle2, Power, History, BarChart3, LogOut } from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard, DemoBadge } from '../components/ui/GlassCard';
import { AnimatedNumber, FadeSlide } from '../components/ui/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { getModuleLang, MODULE_TEXT } from '../i18n/moduleTranslations';
import { updateRequestStatusRpc, confirmCodPaymentRpc, fetchProviderAssignedRequestsRpc, acceptRequestRpc, rejectRequestRpc, setAvailabilityRpc, updateProfileRpc } from '../lib/db';
import { isSupabaseConfigured } from '../lib/supabase';

const PARTNER_STATES = ['accepted', 'en_route', 'arrived', 'completed'] as const;

interface HistoryJob {
  id: string;
  summary: string;
  status: string;
  payout: number;
}

interface PartnerCtxVal {
  jobState: 'pending_accept' | 'active' | 'declined';
  setJobState: (v: 'pending_accept' | 'active' | 'declined') => void;
  step: number;
  setStep: (v: number) => void;
  history: HistoryJob[];
  setHistory: React.Dispatch<React.SetStateAction<HistoryJob[]>>;
}

const PartnerCtx = createContext<PartnerCtxVal | null>(null);
function usePartner() {
  const ctx = useContext(PartnerCtx);
  if (!ctx) throw new Error('usePartner must be used inside PartnerLayout');
  return ctx;
}

export function PartnerLayout() {
  const { lang, sessions, logoutRole } = useApp();
  const location = useLocation();
  const session = sessions.partner;
  const t = MODULE_TEXT[getModuleLang(lang)].partner;
  const authText = MODULE_TEXT[getModuleLang(lang)].auth;

  const [onDuty, setOnDuty] = useState(true);
  const [jobState, setJobState] = useState<'pending_accept' | 'active' | 'declined'>('pending_accept');
  const [step, setStep] = useState(0);
  const [history, setHistory] = useState<HistoryJob[]>([
    { id: 'FRQ-DEMO-8410', summary: 'petrol · 5 L', status: 'completed', payout: 250 },
    { id: 'FRQ-DEMO-8380', summary: 'tyre', status: 'completed', payout: 300 },
  ]);

  if (!session || session.role !== 'partner') {
    return <Navigate to="/partner/login" state={{ from: location }} replace />;
  }

  const links = [
    { to: '/partner', label: t.tabs.jobs, end: true },
    { to: '/partner/profile', label: t.tabs.profile, end: false },
    { to: '/partner/history', label: t.tabs.history, end: false },
    { to: '/partner/metrics', label: t.tabs.performance, end: false },
  ];

  return (
    <PartnerCtx.Provider value={{ jobState, setJobState, step, setStep, history, setHistory }}>
      <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: t.title }]}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-semibold text-white">{session.name}</span>
            <span className="font-mono text-slate-400">({session.email})</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                const next = !onDuty;
                setOnDuty(next);
                try {
                  await setAvailabilityRpc(next);
                } catch {
                  setOnDuty(!next);
                }
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 ${
                onDuty
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {onDuty ? t.available : t.unavailable}
            </button>
            <button
              onClick={() => logoutRole('partner')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              {authText.logout}
            </button>
          </div>
        </div>

        <nav aria-label="Partner navigation" className="inline-flex p-1 rounded-2xl fr-glass gap-1 overflow-x-auto max-w-full">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  isActive ? 'fr-glass-active text-white' : 'text-slate-400 hover:text-white'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <Outlet />
      </PageShell>
    </PartnerCtx.Provider>
  );
}

export function PartnerJobsPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].partner;
  const { jobState, setJobState, step, setStep, setHistory } = usePartner();
  const [jobsList, setJobsList] = useState<Array<{ id: string; summary: string; status: string; payment_status: string | null; tx_ref: string | null }>>([]);
  const [activeJobId, setActiveJobId] = useState<string>(isSupabaseConfigured ? '' : 'FRQ-DEMO-8421');
  const [activeJobSummary, setActiveJobSummary] = useState<string>('Petrol Assist · 5 L · 1.4 km');
  const [codRef, setCodRef] = useState<string | null>(null);
  const [rpcErr, setRpcErr] = useState('');

  const selectJob = (job: { id: string; summary: string; status: string; payment_status: string | null; tx_ref: string | null }) => {
    setActiveJobId(job.id);
    setActiveJobSummary(job.summary);
    if (job.status === 'submitted') {
      setJobState('pending_accept');
      setStep(0);
    } else {
      const idx = PARTNER_STATES.indexOf(job.status as (typeof PARTNER_STATES)[number]);
      setJobState('active');
      setStep(idx >= 0 ? idx : 0);
    }
    setCodRef(job.payment_status === 'paid' && job.tx_ref ? job.tx_ref : null);
  };

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchProviderAssignedRequestsRpc()
      .then((rows) => {
        const mapped = rows.map((r) => ({
          id: r.id,
          summary: `${r.service.toUpperCase()}${r.litres ? ` · ${r.litres} L` : ''}`,
          status: r.status,
          payment_status: r.payment_status,
          tx_ref: r.tx_ref,
        }));
        setJobsList(mapped);
        if (mapped[0]) selectJob(mapped[0]);
      })
      .catch((err) => {
        setRpcErr(err instanceof Error ? err.message : 'Unable to load assigned jobs.');
      });
  }, []);

  const advanceStatus = async () => {
    if (!activeJobId) return;
    setRpcErr('');
    const next = Math.min(PARTNER_STATES.length - 1, step + 1);
    const nextStatus = PARTNER_STATES[next];
    try {
      if (nextStatus === 'en_route' || nextStatus === 'arrived' || nextStatus === 'completed') {
        await updateRequestStatusRpc(activeJobId, nextStatus);
      }
      setStep(next);
      if (next === PARTNER_STATES.length - 1) {
        setHistory((prev) =>
          prev.some((h) => h.id === activeJobId)
            ? prev
            : [{ id: activeJobId, summary: activeJobSummary, status: 'completed', payout: 250 }, ...prev]
        );
      }
    } catch (err) {
      setRpcErr(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-white">
              {activeJobId ? `Assigned Job · #${activeJobId}` : 'No Assigned Jobs'}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Server-enforced transitions: accepted → en_route → arrived → completed
            </p>
          </div>
          <DemoBadge label={activeJobId.startsWith('FRQ-DEMO-') ? 'PARTNER SIM' : 'PARTNER LIVE'} />
        </div>

        {rpcErr && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
            {rpcErr}
          </div>
        )}

        {jobsList.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {jobsList.map((j) => (
              <button
                key={j.id}
                onClick={() => selectJob(j)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono border ${
                  j.id === activeJobId
                    ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-200'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {j.id.slice(0, 8)} · {j.summary}
              </button>
            ))}
          </div>
        )}

        {!activeJobId ? (
          <p className="text-xs text-slate-400 py-6 text-center">{t.emptyJobs}</p>
        ) : jobState === 'declined' ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-xs text-slate-400">{t.emptyJobs}</p>
            <button
              onClick={() => {
                setJobState('pending_accept');
                setStep(0);
              }}
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-cyan-300"
            >
              Restore Demo Job
            </button>
          </div>
        ) : jobState === 'pending_accept' ? (
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-white">Petrol Assist · 5 L · 1.4 km</p>
              <p className="text-xs text-slate-400 mt-1">Assigned by DEMO Fuel Point (not real)</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  setRpcErr('');
                  try {
                    if (isSupabaseConfigured && !activeJobId.startsWith('FRQ-DEMO-')) {
                      await acceptRequestRpc(activeJobId);
                    }
                    setJobState('active');
                  } catch (err) {
                    setRpcErr(err instanceof Error ? err.message : 'Unable to accept job.');
                  }
                }}
                className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
              >
                {t.acceptJob}
              </button>
              <button
                onClick={async () => {
                  setRpcErr('');
                  try {
                    if (isSupabaseConfigured && !activeJobId.startsWith('FRQ-DEMO-')) {
                      await rejectRequestRpc(activeJobId);
                    }
                    setJobState('declined');
                  } catch (err) {
                    setRpcErr(err instanceof Error ? err.message : 'Unable to reject job.');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs font-semibold text-rose-200"
              >
                {t.rejectJob}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PARTNER_STATES.map((st, idx) => (
                <div
                  key={st}
                  className={`p-3 rounded-xl border text-center ${
                    idx <= step ? 'fr-glass-active text-white' : 'bg-white/[0.02] border-white/10 text-slate-500'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 mx-auto mb-1" />
                  <p className="text-xs font-mono uppercase">{st.replace('_', ' ')}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-300 flex items-center gap-1.5">
                <Navigation className="w-4 h-4 text-cyan-300" />
                Simulated navigation active · Status: {PARTNER_STATES[step]}
              </span>
              {step < PARTNER_STATES.length - 1 ? (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={advanceStatus}
                  className="px-5 py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
                >
                  {t.advance} ({PARTNER_STATES[step + 1].replace('_', ' ')})
                </motion.button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-200">
                    Job Completed (Simulated)
                  </span>
                  {codRef ? (
                    <span className="px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-xs font-mono text-cyan-200">
                      COD Paid: {codRef}
                    </span>
                  ) : (
                    <button
                      onClick={async () => {
                        setRpcErr('');
                        try {
                          const res = await confirmCodPaymentRpc(activeJobId);
                          setCodRef(res.txRef);
                        } catch (err) {
                          setRpcErr(err instanceof Error ? err.message : 'COD confirmation failed.');
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-semibold text-amber-200"
                    >
                      Confirm COD Receipt
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </GlassCard>
    </FadeSlide>
  );
}

export function PartnerProfilePage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].partner;
  const [partnerName, setPartnerName] = useState('Vikram Nair');
  const [vehicleKit, setVehicleKit] = useState('Two-Wheeler + Portable Fuel/Tyre Kit');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    if (partnerName.trim().length < 2) {
      setProfileErr('Partner name must be at least 2 characters.');
      return;
    }
    try {
      await updateProfileRpc({ fullName: partnerName.trim(), phone: '', language: lang });
      setProfileMsg(isSupabaseConfigured ? 'Partner profile saved.' : 'Partner profile updated (Simulated).');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to save partner profile.');
    }
  };

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-cyan-300" />
            <h1 className="text-base font-bold text-white">{t.tabs.profile}</h1>
          </div>
          <span className="text-xs font-semibold text-emerald-300">Verified (DEMO)</span>
        </div>

        <form onSubmit={saveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Partner Name</label>
            <input
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Vehicle / Equipment</label>
            <input
              value={vehicleKit}
              onChange={(e) => setVehicleKit(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <button type="submit" className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white">
              Save Partner Profile
            </button>
            {profileMsg && <span className="text-xs text-emerald-300">{profileMsg}</span>}
            {profileErr && <span className="text-xs text-rose-400">{profileErr}</span>}
          </div>
        </form>
      </GlassCard>
    </FadeSlide>
  );
}

export function PartnerHistoryPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].partner;
  const { history } = usePartner();

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-cyan-300" />
          <h1 className="text-sm font-bold text-white">{t.tabs.history}</h1>
        </div>
        <div className="space-y-2 text-xs font-mono">
          {history.map((h) => (
            <div key={h.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex justify-between">
              <span className="text-white">
                {h.id} · {h.summary}
              </span>
              <span className="text-emerald-300">
                {h.status} · ₹{h.payout}
              </span>
            </div>
          ))}
        </div>
      </GlassCard>
    </FadeSlide>
  );
}

export function PartnerMetricsPage() {
  const { history } = usePartner();
  const totalEarnings = 4300 + history.reduce((sum, h) => sum + h.payout, 0);

  return (
    <FadeSlide className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <GlassCard className="p-5">
        <p className="text-xs text-slate-400">Completed Demo Jobs</p>
        <p className="text-2xl font-bold text-white mt-1">
          <AnimatedNumber value={16 + history.length} />
        </p>
      </GlassCard>
      <GlassCard className="p-5">
        <p className="text-xs text-slate-400">Simulated Earnings (Future Ready)</p>
        <p className="text-2xl font-bold text-white mt-1">
          ₹<AnimatedNumber value={totalEarnings} />
        </p>
      </GlassCard>
      <GlassCard className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-400">On-Time Arrival</p>
          <BarChart3 className="w-4 h-4 text-cyan-300" />
        </div>
        <p className="text-2xl font-bold text-cyan-300 mt-1">94%</p>
      </GlassCard>
    </FadeSlide>
  );
}
