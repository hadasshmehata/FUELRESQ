import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Activity, FileSearch, Sparkles, RotateCcw, CheckCircle2 } from 'lucide-react';
import { GlassCard, DemoBadge } from '../ui/GlassCard';
import { AnimatedNumber, FadeSlide, FR_EASE } from '../ui/MotionPrimitives';
import { ADMIN_DEMAND_SERIES } from '../../data/demoData';
import { RoleAuthGate, RoleSession } from '../auth/RoleAuthGate';
import { getModuleLang, MODULE_TEXT } from '../../i18n/moduleTranslations';

type AdminTab =
  | 'overview'
  | 'customers'
  | 'suppliers'
  | 'partners'
  | 'requests'
  | 'complaints'
  | 'audit';

export function AdminPortal({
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
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const maxVal = 60;
  const [tab, setTab] = useState<AdminTab>('overview');
  const [chartFilter, setChartFilter] = useState<'all' | 'fuel' | 'roadside'>('all');

  const [customers, setCustomers] = useState([
    { id: 'u1', email: 'customer@demo.test', name: 'Aarav Rao', role: 'customer' },
    { id: 'u2', email: 'priya@demo.test', name: 'Priya Nair', role: 'customer' },
  ]);
  const [customerSearch, setCustomerSearch] = useState('');

  const [suppliers, setSuppliers] = useState([
    { id: '10000000-...0001', name: 'DEMO Fuel Point (not real)', verified: true },
    { id: '10000000-...0002', name: 'DEMO Roadside Garage (not real)', verified: true },
  ]);

  const [partners, setPartners] = useState([
    { email: 'delivery@demo.test', role: 'delivery', provider: 'DEMO Fuel Point', verified: true },
    { email: 'mechanic@demo.test', role: 'mechanic', provider: 'DEMO Roadside Garage', verified: true },
  ]);

  const [requests, setRequests] = useState([
    { id: 'FRQ-DEMO-8421', service: 'petrol · 5 L', status: 'en_route', provider: 'DEMO Fuel Point' },
    { id: 'FRQ-DEMO-8429', service: 'tyre', status: 'submitted', provider: 'DEMO Roadside Garage' },
  ]);

  const [complaints, setComplaints] = useState([
    { id: 'CMP-101', body: 'Delayed ETA estimate on highway stretch (Demo)', resolved: false },
  ]);

  const [auditQuery, setAuditQuery] = useState('');
  const [auditEntries, setAuditEntries] = useState([
    'verify 10000000-...0001 true',
    'route FRQ-DEMO-8421 to 10000000-...0001',
    'assign FRQ-DEMO-8421 to delivery@demo.test',
    'request FRQ-DEMO-8421 en_route',
  ]);

  const appendAudit = (entry: string) => {
    setAuditEntries((a) => [entry, ...a.slice(0, 14)]);
  };

  const updateCustomerRole = (id: string, role: string) => {
    setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, role } : c)));
    appendAudit(`role ${id} ${role}`);
  };

  const toggleSupplierVerify = (id: string) => {
    setSuppliers((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = !s.verified;
        appendAudit(`verify ${id} ${next}`);
        return { ...s, verified: next };
      })
    );
  };

  const togglePartnerVerify = (email: string) => {
    setPartners((prev) =>
      prev.map((p) => {
        if (p.email !== email) return p;
        const next = !p.verified;
        appendAudit(`partner verify ${email} ${next}`);
        return { ...p, verified: next };
      })
    );
  };

  const releaseRequest = (id: string) => {
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'submitted', provider: 'Unassigned' } : r))
    );
    appendAudit(`release ${id} (admin_release)`);
  };

  const toggleComplaint = (id: string) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = !c.resolved;
        appendAudit(`${next ? 'resolve' : 'reopen'} complaint ${id}`);
        return { ...c, resolved: next };
      })
    );
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.email.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.name.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const filteredAudit = auditEntries.filter((e) =>
    e.toLowerCase().includes(auditQuery.toLowerCase())
  );

  return (
    <RoleAuthGate
      portalRole="admin"
      lang={lang}
      session={session}
      onLogin={onLogin}
      onLogout={onLogout}
    >
      <FadeSlide className="space-y-5">
        <div className="inline-flex p-1 rounded-2xl fr-glass gap-1 overflow-x-auto max-w-full">
          {(Object.entries(t.tabs) as [AdminTab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative shrink-0 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === id ? 'text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab === id && (
                <motion.span
                  layoutId="admin-subtab"
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-xl fr-glass-active"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Verified Demo Providers',
                  val: suppliers.filter((s) => s.verified).length,
                  icon: ShieldCheck,
                },
                { label: 'Active Requests', val: requests.length, icon: Activity },
                { label: 'Audit Events Logged', val: 10 + auditEntries.length, icon: FileSearch },
                { label: 'AI Demand Index', val: 84, icon: Sparkles },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <GlassCard key={kpi.label} className="p-5">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="text-xs">{kpi.label}</span>
                      <Icon className="w-4 h-4 text-cyan-300" />
                    </div>
                    <p className="text-2xl font-bold text-white mt-2">
                      <AnimatedNumber value={kpi.val} />
                    </p>
                  </GlassCard>
                );
              })}
            </div>

            <GlassCard className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    AI Fuel & Roadside Demand Prediction (Simulated)
                  </h3>
                  <p className="text-xs text-slate-400">Hourly forecast for Hyderabad demo zone</p>
                </div>
                <div className="flex items-center gap-2">
                  {(['all', 'fuel', 'roadside'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setChartFilter(f)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize border ${
                        chartFilter === f
                          ? 'bg-cyan-400/20 border-cyan-400/40 text-cyan-200'
                          : 'bg-white/5 border-white/10 text-slate-400'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                  <DemoBadge label="AI FORECAST" />
                </div>
              </div>

              <div className="h-48 flex items-end justify-between gap-3 pt-4">
                {ADMIN_DEMAND_SERIES.map((d, idx) => (
                  <div
                    key={d.hour}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                  >
                    <div className="w-full flex items-end justify-center gap-1.5 h-36">
                      {chartFilter !== 'roadside' && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${(d.fuel / maxVal) * 100}%` }}
                          transition={{ duration: 0.65, delay: idx * 0.06, ease: FR_EASE }}
                          className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-electric-500 to-cyan-400"
                        />
                      )}
                      {chartFilter !== 'fuel' && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${(d.roadside / maxVal) * 100}%` }}
                          transition={{ duration: 0.65, delay: idx * 0.06 + 0.08, ease: FR_EASE }}
                          className="w-3 sm:w-4 rounded-t-md bg-white/20"
                        />
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">{d.hour}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        )}

        {tab === 'customers' && (
          <GlassCard className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">{t.tabs.customers}</h3>
                <p className="text-xs text-slate-400">
                  Trusted emergency contacts are private and never exposed to admins (0003).
                </p>
              </div>
              <input
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer..."
                className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="space-y-2.5">
              {filteredCustomers.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{c.name}</p>
                    <p className="font-mono text-slate-400">{c.email}</p>
                  </div>
                  <select
                    aria-label={`Role for ${c.email}`}
                    value={c.role}
                    onChange={(e) => updateCustomerRole(c.id, e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-cyan-300"
                  >
                    <option value="customer">customer</option>
                    <option value="bunk_worker">bunk_worker</option>
                    <option value="delivery">delivery</option>
                    <option value="mechanic">mechanic</option>
                  </select>
                </div>
              ))}
            </div>
          </GlassCard>
        )}

        {tab === 'suppliers' && (
          <GlassCard className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-white">{t.tabs.suppliers}</h3>
            {suppliers.map((s) => (
              <div
                key={s.id}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-white">{s.name}</p>
                  <p className="text-[11px] font-mono text-slate-400">{s.id}</p>
                </div>
                <button
                  onClick={() => toggleSupplierVerify(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    s.verified
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {s.verified ? t.suspend : t.verify}
                </button>
              </div>
            ))}
          </GlassCard>
        )}

        {tab === 'partners' && (
          <GlassCard className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-white">{t.tabs.partners}</h3>
            {partners.map((p) => (
              <div
                key={p.email}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="text-white font-semibold">{p.email}</p>
                  <p className="font-mono text-slate-400">
                    {p.role} · {p.provider}
                  </p>
                </div>
                <button
                  onClick={() => togglePartnerVerify(p.email)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    p.verified
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {p.verified ? t.suspend : t.verify}
                </button>
              </div>
            ))}
          </GlassCard>
        )}

        {tab === 'requests' && (
          <GlassCard className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-white">{t.tabs.requests}</h3>
            {requests.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="text-xs">
                  <p className="font-semibold text-white">
                    {r.id} · {r.service}
                  </p>
                  <p className="text-slate-400 font-mono">
                    {r.status} · {r.provider}
                  </p>
                </div>
                <button
                  onClick={() => releaseRequest(r.id)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-200 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.release}
                </button>
              </div>
            ))}
          </GlassCard>
        )}

        {tab === 'complaints' && (
          <GlassCard className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-white">{t.tabs.complaints}</h3>
            {complaints.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="text-xs">
                  <p className="font-mono text-cyan-300">{c.id}</p>
                  <p className="text-white mt-0.5">{c.body}</p>
                </div>
                <button
                  onClick={() => toggleComplaint(c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 ${
                    c.resolved
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                      : 'fr-cta-gradient text-white'
                  }`}
                >
                  {c.resolved ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Resolved
                    </>
                  ) : (
                    t.resolve
                  )}
                </button>
              </div>
            ))}
          </GlassCard>
        )}

        {tab === 'audit' && (
          <GlassCard className="p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">{t.tabs.audit}</h3>
              <input
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="Filter audit logs..."
                className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="space-y-2 font-mono text-[11px]">
              {filteredAudit.map((entry, idx) => (
                <div
                  key={`${entry}-${idx}`}
                  className="px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-cyan-200 truncate"
                >
                  {entry}
                </div>
              ))}
            </div>
          </GlassCard>
        )}
      </FadeSlide>
    </RoleAuthGate>
  );
}
