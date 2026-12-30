import { useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, CheckCircle2, Power, History, BarChart3, MapPin, RefreshCw } from 'lucide-react';
import { GlassCard, DemoBadge } from '../ui/GlassCard';
import { AnimatedNumber, FadeSlide } from '../ui/MotionPrimitives';
import { RoleAuthGate, RoleSession } from '../auth/RoleAuthGate';
import { getModuleLang, MODULE_TEXT } from '../../i18n/moduleTranslations';

type SupplierTab = 'queue' | 'profile' | 'history' | 'performance';

interface IncomingReq {
  id: string;
  service: string;
  litres: number;
  distanceKm: number;
  status: 'submitted' | 'accepted' | 'rejected' | 'completed';
  assignee: string;
}

const INITIAL_REQUESTS: IncomingReq[] = [
  {
    id: 'FRQ-DEMO-8421',
    service: 'petrol',
    litres: 5,
    distanceKm: 1.4,
    status: 'submitted',
    assignee: 'delivery@demo.test',
  },
  {
    id: 'FRQ-DEMO-8429',
    service: 'diesel',
    litres: 10,
    distanceKm: 3.2,
    status: 'submitted',
    assignee: 'delivery@demo.test',
  },
  {
    id: 'FRQ-DEMO-8410',
    service: 'petrol',
    litres: 5,
    distanceKm: 2.0,
    status: 'completed',
    assignee: 'delivery@demo.test',
  },
  {
    id: 'FRQ-DEMO-8398',
    service: 'diesel',
    litres: 10,
    distanceKm: 4.5,
    status: 'rejected',
    assignee: 'delivery2@demo.test',
  },
];

export function SupplierPortal({
  lang,
  session,
  onLogin,
  onLogout,
}: {
  lang: string;
  session: RoleSession | null;
  onLogin: (s: RoleSession) => void;
  onLogout: () => void;
}) {
  const t = MODULE_TEXT[getModuleLang(lang)].supplier;
  const [tab, setTab] = useState<SupplierTab>('queue');
  const [available, setAvailable] = useState(true);
  const [stationName, setStationName] = useState('DEMO Fuel Point (not real)');
  const [radiusM, setRadiusM] = useState('10000');
  const [radiusMsg, setRadiusMsg] = useState('');
  const [radiusErr, setRadiusErr] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'accepted' | 'completed' | 'rejected'>('all');

  const [requests, setRequests] = useState<IncomingReq[]>(INITIAL_REQUESTS);

  const updateReq = (id: string, status: IncomingReq['status']) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  const updateAssignee = (id: string, assignee: string) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, assignee } : r)));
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

  const saveRadius = (e: React.FormEvent) => {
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
    setRadiusMsg(`Saved ${stationName.trim()} · Radius ${num} m`);
  };

  const activeQueue = requests.filter((r) => r.status === 'submitted' || r.status === 'accepted');
  const historyRows = requests.filter((r) =>
    historyFilter === 'all' ? r.status !== 'submitted' : r.status === historyFilter
  );
  const completedCount = 41 + requests.filter((r) => r.status === 'completed').length;
  const acceptedOrCompleted = requests.filter(
    (r) => r.status === 'accepted' || r.status === 'completed'
  ).length;
  const decided = requests.filter((r) => r.status !== 'submitted').length;
  const acceptanceRate = decided > 0 ? Math.round((acceptedOrCompleted / decided) * 100) : 100;

  return (
    <RoleAuthGate
      portalRole="supplier"
      lang={lang}
      session={session}
      onLogin={onLogin}
      onLogout={onLogout}
    >
      <FadeSlide className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl fr-glass gap-1 overflow-x-auto max-w-full">
            {(
              [
                ['queue', t.tabs.queue],
                ['profile', t.tabs.profile],
                ['history', t.tabs.history],
                ['performance', t.tabs.performance],
              ] as [SupplierTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  tab === id ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab === id && (
                  <motion.span
                    layoutId="supplier-subtab"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-xl fr-glass-active"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
          <button
            onClick={() => setAvailable(!available)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 ${
              available
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {available ? t.online : t.offline}
          </button>
        </div>

        {tab === 'queue' && (
          <GlassCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-cyan-300" />
                <h2 className="text-base font-bold text-white">{stationName}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={addDemoIncoming}
                  className="px-3 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-300 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" />
                  Simulate New Request
                </button>
                <DemoBadge />
              </div>
            </div>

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
                        {req.distanceKm} km away · Status:{' '}
                        <span className="text-cyan-300 font-mono">{req.status}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Assign partner for ${req.id}`}
                        value={req.assignee}
                        onChange={(e) => updateAssignee(req.id, e.target.value)}
                        className="px-3 py-2 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white"
                      >
                        <option value="delivery@demo.test">delivery@demo.test</option>
                        <option value="delivery2@demo.test">delivery2@demo.test</option>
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
                      ) : (
                        <button
                          onClick={() => updateReq(req.id, 'completed')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs text-emerald-200"
                        >
                          Assigned: {req.assignee} · Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        )}

        {tab === 'profile' && (
          <GlassCard className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-cyan-300" />
                <h3 className="text-base font-bold text-white">{t.tabs.profile}</h3>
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">{t.radiusLabel}</label>
                <input
                  type="number"
                  value={radiusM}
                  onChange={(e) => setRadiusM(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
                >
                  {t.saveRadius}
                </button>
                {radiusMsg && <span className="text-xs text-emerald-300">{radiusMsg}</span>}
                {radiusErr && <span className="text-xs text-rose-400">{radiusErr}</span>}
              </div>
            </form>
          </GlassCard>
        )}

        {tab === 'history' && (
          <GlassCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-cyan-300" />
                <h3 className="text-sm font-bold text-white">
                  {t.tabs.history} (FR-02 Non-PII Summary)
                </h3>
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
            <p className="text-xs text-slate-400">
              Customer IDs and locations are omitted by `provider_request_history()`.
            </p>
            <div className="space-y-2 text-xs font-mono">
              {historyRows.map((row) => (
                <div
                  key={row.id}
                  className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex justify-between"
                >
                  <span className="text-white">
                    {row.id} · {row.service} · {row.litres} L
                  </span>
                  <span
                    className={
                      row.status === 'completed'
                        ? 'text-emerald-300'
                        : row.status === 'accepted'
                        ? 'text-cyan-300'
                        : 'text-rose-300'
                    }
                  >
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </GlassCard>
        )}

        {tab === 'performance' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
          </div>
        )}
      </FadeSlide>
    </RoleAuthGate>
  );
}
