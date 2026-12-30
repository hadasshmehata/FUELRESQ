import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Building2, CheckCircle2, Power, History, BarChart3, MapPin, RefreshCw, LogOut } from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard, DemoBadge } from '../components/ui/GlassCard';
import { AnimatedNumber, FadeSlide } from '../components/ui/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { getModuleLang, MODULE_TEXT } from '../i18n/moduleTranslations';
import {
  setAvailabilityRpc,
  acceptRequestRpc,
  rejectRequestRpc,
  assignRequestRpc,
  confirmCodPaymentRpc,
  fetchProviderAssignedRequestsRpc,
  providerStaffListRpc,
  fetchMyProviderIdRpc,
  updateProviderProfileRpc,
} from '../lib/db';
import { isSupabaseConfigured } from '../lib/supabase';

interface IncomingReq {
  id: string;
  service: string;
  litres: number;
  distanceKm: number;
  status: 'submitted' | 'accepted' | 'rejected' | 'completed';
  assignee: string;
  paymentMethod?: 'upi' | 'card' | 'cash';
  codConfirmed?: boolean;
  codTxRef?: string;
}

const INITIAL_REQUESTS: IncomingReq[] = [
  { id: 'FRQ-DEMO-8421', service: 'petrol', litres: 5, distanceKm: 1.4, status: 'submitted', assignee: 'delivery@demo.test', paymentMethod: 'cash' },
  { id: 'FRQ-DEMO-8429', service: 'diesel', litres: 10, distanceKm: 3.2, status: 'submitted', assignee: 'delivery@demo.test', paymentMethod: 'upi' },
  { id: 'FRQ-DEMO-8410', service: 'petrol', litres: 5, distanceKm: 2.0, status: 'completed', assignee: 'delivery@demo.test', paymentMethod: 'cash' },
  { id: 'FRQ-DEMO-8398', service: 'diesel', litres: 10, distanceKm: 4.5, status: 'rejected', assignee: 'delivery2@demo.test' },
];

interface SupplierCtxVal {
  providerId: string | null;
  requests: IncomingReq[];
  setRequests: React.Dispatch<React.SetStateAction<IncomingReq[]>>;
  stationName: string;
  setStationName: (v: string) => void;
  radiusM: string;
  setRadiusM: (v: string) => void;
}

const SupplierCtx = createContext<SupplierCtxVal | null>(null);
function useSupplier() {
  const ctx = useContext(SupplierCtx);
  if (!ctx) throw new Error('useSupplier must be used inside SupplierLayout');
  return ctx;
}

export function SupplierLayout() {
  const { lang, sessions, logoutRole } = useApp();
  const location = useLocation();
  const session = sessions.supplier;
  const t = MODULE_TEXT[getModuleLang(lang)].supplier;
  const authText = MODULE_TEXT[getModuleLang(lang)].auth;

  const [available, setAvailable] = useState(true);
  const [availErr, setAvailErr] = useState('');
  const [providerId, setProviderId] = useState<string | null>(null);
  const [stationName, setStationName] = useState('DEMO Fuel Point (not real)');
  const [radiusM, setRadiusM] = useState('10000');
  const [requests, setRequests] = useState<IncomingReq[]>(isSupabaseConfigured ? [] : INITIAL_REQUESTS);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchMyProviderIdRpc()
      .then((pid) => setProviderId(pid))
      .catch(() => setProviderId(null));
    void fetchProviderAssignedRequestsRpc()
      .then((rows) => {
        setRequests(
          rows.map((r) => ({
            id: r.id,
            service: r.service,
            litres: Number(r.litres ?? 0),
            distanceKm: 0,
            status: (r.status === 'accepted' || r.status === 'completed' || r.status === 'rejected'
              ? r.status
              : 'submitted') as IncomingReq['status'],
            assignee: 'Assigned Staff',
            paymentMethod: r.payment_method as IncomingReq['paymentMethod'],
            codConfirmed: r.payment_status === 'paid',
            codTxRef: r.tx_ref ?? undefined,
          }))
        );
      })
      .catch((err) => {
        setAvailErr(err instanceof Error ? err.message : 'Unable to load supplier requests.');
      });
  }, []);

  if (!session || session.role !== 'supplier') {
    return <Navigate to="/supplier/login" state={{ from: location }} replace />;
  }

  const links = [
    { to: '/supplier', label: t.tabs.queue, end: true },
    { to: '/supplier/profile', label: t.tabs.profile, end: false },
    { to: '/supplier/history', label: t.tabs.history, end: false },
    { to: '/supplier/metrics', label: t.tabs.performance, end: false },
  ];

  return (
    <SupplierCtx.Provider value={{ providerId, requests, setRequests, stationName, setStationName, radiusM, setRadiusM }}>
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
                setAvailErr('');
                const next = !available;
                setAvailable(next);
                try {
                  await setAvailabilityRpc(next);
                } catch (err) {
                  setAvailable(!next);
                  setAvailErr(err instanceof Error ? err.message : 'Failed to update availability.');
                }
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 ${
                available
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {available ? t.online : t.offline}
            </button>
            <button
              onClick={() => logoutRole('supplier')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              {authText.logout}
            </button>
          </div>
        </div>
        {availErr && (
          <div className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
            {availErr}
          </div>
        )}

        <nav aria-label="Supplier navigation" className="inline-flex p-1 rounded-2xl fr-glass gap-1 overflow-x-auto max-w-full">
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
    </SupplierCtx.Provider>
  );
}

export function SupplierQueuePage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].supplier;
  const { requests, setRequests, stationName } = useSupplier();
  const [rpcErr, setRpcErr] = useState('');
  const [staff, setStaff] = useState<Array<{ user_id: string; full_name: string; role: string }>>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void providerStaffListRpc()
      .then((rows) => setStaff(rows))
      .catch(() => {});
  }, []);

  const activeQueue = requests.filter((r) => r.status === 'submitted' || r.status === 'accepted' || (r.status === 'completed' && r.paymentMethod === 'cash' && !r.codConfirmed));

  const confirmCod = async (id: string) => {
    setRpcErr('');
    try {
      const res = await confirmCodPaymentRpc(id);
      setRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, codConfirmed: true, codTxRef: res.txRef } : r))
      );
    } catch (err) {
      setRpcErr(err instanceof Error ? err.message : 'COD confirmation failed.');
    }
  };

  const updateReq = async (id: string, status: IncomingReq['status']) => {
    setRpcErr('');
    try {
      if (status === 'accepted') await acceptRequestRpc(id);
      if (status === 'rejected') await rejectRequestRpc(id);
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    } catch (err) {
      setRpcErr(err instanceof Error ? err.message : 'Request update failed.');
    }
  };

  const updateAssignee = async (id: string, assignee: string) => {
    setRpcErr('');
    try {
      if (isSupabaseConfigured && !id.startsWith('FRQ-DEMO-')) {
        await assignRequestRpc(id, assignee);
      }
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, assignee } : r)));
    } catch (err) {
      setRpcErr(err instanceof Error ? err.message : 'Worker assignment failed.');
    }
  };

  const addDemoIncoming = () => {
    const nextNum = 8430 + requests.length;
    setRequests((prev) => [
      {
        id: `FRQ-DEMO-${nextNum}`,
        service: nextNum % 2 === 0 ? 'petrol' : 'diesel',
        litres: 5,
        distanceKm: 1.8,
        status: 'submitted',
        assignee: 'delivery@demo.test',
      },
      ...prev,
    ]);
  };

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-cyan-300" />
            <h1 className="text-base font-bold text-white">{stationName}</h1>
          </div>
          <div className="flex items-center gap-2">
            {!isSupabaseConfigured && (
              <button
                onClick={addDemoIncoming}
                className="px-3 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-300 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3 h-3" />
                Simulate New Request
              </button>
            )}
            <DemoBadge />
          </div>
        </div>

        {rpcErr && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
            {rpcErr}
          </div>
        )}

        {activeQueue.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">{t.emptyQueue}</p>
        ) : (
          <div className="space-y-3">
            {activeQueue.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-white">
                    {req.id} · {req.service.toUpperCase()} ({req.litres} L)
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {req.distanceKm} km away · Status: <span className="text-cyan-300 font-mono">{req.status}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Assign partner for ${req.id}`}
                    value={req.assignee}
                    onChange={(e) => void updateAssignee(req.id, e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white"
                  >
                    {isSupabaseConfigured ? (
                      staff.length > 0 ? (
                        staff.map((st) => (
                          <option key={st.user_id} value={st.user_id}>
                            {st.full_name || st.user_id.slice(0, 8)} ({st.role})
                          </option>
                        ))
                      ) : (
                        <option value="">No provider staff found</option>
                      )
                    ) : (
                      <>
                        <option value="delivery@demo.test">delivery@demo.test</option>
                        <option value="delivery2@demo.test">delivery2@demo.test</option>
                      </>
                    )}
                  </select>
                  {req.status === 'submitted' ? (
                    <>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => updateReq(req.id, 'accepted')}
                        className="px-3.5 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
                      >
                        {t.accept}
                      </motion.button>
                      <button
                        onClick={() => updateReq(req.id, 'rejected')}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-semibold text-rose-200"
                      >
                        {t.reject}
                      </button>
                    </>
                  ) : req.status === 'accepted' ? (
                    <button
                      onClick={() => updateReq(req.id, 'completed')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs text-emerald-200"
                    >
                      Assigned: {req.assignee} · Complete
                    </button>
                  ) : req.paymentMethod === 'cash' && !req.codConfirmed ? (
                    <button
                      onClick={() => void confirmCod(req.id)}
                      className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-semibold text-amber-200"
                    >
                      Confirm COD Receipt
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </FadeSlide>
  );
}

export function SupplierProfilePage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].supplier;
  const { providerId, stationName, setStationName, radiusM, setRadiusM } = useSupplier();
  const [radiusMsg, setRadiusMsg] = useState('');
  const [radiusErr, setRadiusErr] = useState('');

  const saveRadius = async (e: React.FormEvent) => {
    e.preventDefault();
    setRadiusMsg('');
    setRadiusErr('');
    const num = Number(radiusM);
    if (!Number.isFinite(num) || num <= 0) {
      setRadiusErr('Service radius must be positive (FR-04).');
      return;
    }
    if (stationName.trim().length < 2) {
      setRadiusErr('Station name must be at least 2 characters (FR-05).');
      return;
    }
    try {
      if (isSupabaseConfigured) {
        if (!providerId) {
          setRadiusErr('Provider record not found for this account.');
          return;
        }
        await updateProviderProfileRpc(providerId, stationName.trim(), num);
      }
      setRadiusMsg(`Saved ${stationName.trim()} · Radius ${num} m`);
    } catch (err) {
      setRadiusErr(err instanceof Error ? err.message : 'Unable to save provider profile.');
    }
  };

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-cyan-300" />
            <h1 className="text-base font-bold text-white">{t.tabs.profile}</h1>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            {t.verified}
          </span>
        </div>

        <form onSubmit={saveRadius} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Station Name</label>
            <input
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">{t.radiusLabel}</label>
            <input
              type="number"
              value={radiusM}
              onChange={(e) => setRadiusM(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <button type="submit" className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white">
              {t.saveRadius}
            </button>
            {radiusMsg && <span className="text-xs text-emerald-300">{radiusMsg}</span>}
            {radiusErr && <span className="text-xs text-rose-400">{radiusErr}</span>}
          </div>
        </form>
      </GlassCard>
    </FadeSlide>
  );
}

export function SupplierHistoryPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].supplier;
  const { requests } = useSupplier();
  const [historyFilter, setHistoryFilter] = useState<'all' | 'accepted' | 'completed' | 'rejected'>('all');
  const historyRows = requests.filter((r) =>
    historyFilter === 'all' ? r.status !== 'submitted' : r.status === historyFilter
  );

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-300" />
            <h1 className="text-sm font-bold text-white">{t.tabs.history} (FR-02 Non-PII Summary)</h1>
          </div>
          <div className="flex gap-1.5">
            {(['all', 'accepted', 'completed', 'rejected'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setHistoryFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize border ${
                  historyFilter === f
                    ? 'bg-cyan-400/20 border-cyan-400/40 text-cyan-200'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2 text-xs font-mono">
          {historyRows.map((row) => (
            <div key={row.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex justify-between">
              <span className="text-white">
                {row.id} · {row.service} · {row.litres} L
              </span>
              <span className="text-cyan-300">{row.status}</span>
            </div>
          ))}
        </div>
      </GlassCard>
    </FadeSlide>
  );
}

export function SupplierMetricsPage() {
  const { requests } = useSupplier();
  const completedCount = 41 + requests.filter((r) => r.status === 'completed').length;
  const acceptedOrCompleted = requests.filter((r) => r.status === 'accepted' || r.status === 'completed').length;
  const decided = requests.filter((r) => r.status !== 'submitted').length;
  const acceptanceRate = decided > 0 ? Math.round((acceptedOrCompleted / decided) * 100) : 100;

  return (
    <FadeSlide className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <GlassCard className="p-5">
        <p className="text-xs text-slate-400">Completed Demo Orders</p>
        <p className="text-2xl font-bold text-white mt-1">
          <AnimatedNumber value={completedCount} />
        </p>
      </GlassCard>
      <GlassCard className="p-5">
        <p className="text-xs text-slate-400">Live Acceptance Rate</p>
        <p className="text-2xl font-bold text-cyan-300 mt-1">
          <AnimatedNumber value={acceptanceRate} />%
        </p>
      </GlassCard>
      <GlassCard className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-400">Customer Rating (Simulated)</p>
          <BarChart3 className="w-4 h-4 text-cyan-300" />
        </div>
        <p className="text-2xl font-bold text-white mt-1">4.8 / 5</p>
      </GlassCard>
    </FadeSlide>
  );
}
