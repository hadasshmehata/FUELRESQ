import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, Activity, FileSearch, Sparkles, RotateCcw, CheckCircle2, LogOut } from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard, DemoBadge } from '../components/ui/GlassCard';
import { AnimatedNumber, FadeSlide, FR_EASE } from '../components/ui/MotionPrimitives';
import { ADMIN_DEMAND_SERIES } from '../data/demoData';
import { useApp } from '../context/AppContext';
import { getModuleLang, MODULE_TEXT } from '../i18n/moduleTranslations';
import {
  adminSetVerifiedRpc,
  adminReleaseRpc,
  adminListCustomersRpc,
  adminListProvidersRpc,
  adminListRequestsRpc,
  adminListComplaintsRpc,
  adminResolveComplaintRpc,
  adminListAuditLogsRpc,
  adminListPartnersRpc,
  adminListPaymentsRpc,
  adminSetRoleRpc,
} from '../lib/db';
import { isSupabaseConfigured } from '../lib/supabase';

interface AdminCtxVal {
  customers: { id: string; email: string; name: string; role: string }[];
  setCustomers: React.Dispatch<React.SetStateAction<{ id: string; email: string; name: string; role: string }[]>>;
  suppliers: { id: string; name: string; verified: boolean }[];
  setSuppliers: React.Dispatch<React.SetStateAction<{ id: string; name: string; verified: boolean }[]>>;
  partners: { email: string; role: string; provider: string; verified: boolean }[];
  setPartners: React.Dispatch<React.SetStateAction<{ email: string; role: string; provider: string; verified: boolean }[]>>;
  requests: { id: string; service: string; status: string; provider: string }[];
  setRequests: React.Dispatch<React.SetStateAction<{ id: string; service: string; status: string; provider: string }[]>>;
  complaints: { id: string; body: string; resolved: boolean }[];
  setComplaints: React.Dispatch<React.SetStateAction<{ id: string; body: string; resolved: boolean }[]>>;
  payments: { payment_id: string; request_id: string; method: string; status: string; tx_ref: string; amount_paise: number; created_at: string }[];
  paymentsLoading: boolean;
  paymentsErr: string;
  auditEntries: string[];
  appendAudit: (e: string) => void;
}

const AdminCtx = createContext<AdminCtxVal | null>(null);
function useAdmin() {
  const ctx = useContext(AdminCtx);
  if (!ctx) throw new Error('useAdmin must be used inside AdminLayout');
  return ctx;
}

export function AdminLayout() {
  const { lang, sessions, logoutRole } = useApp();
  const location = useLocation();
  const session = sessions.admin;
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const authText = MODULE_TEXT[getModuleLang(lang)].auth;

  const [customers, setCustomers] = useState(
    isSupabaseConfigured
      ? []
      : [
          { id: 'u1', email: 'customer@demo.test', name: 'Aarav Rao', role: 'customer' },
          { id: 'u2', email: 'priya@demo.test', name: 'Priya Nair', role: 'customer' },
        ]
  );
  const [suppliers, setSuppliers] = useState(
    isSupabaseConfigured
      ? []
      : [
          { id: '10000000-...0001', name: 'DEMO Fuel Point (not real)', verified: true },
          { id: '10000000-...0002', name: 'DEMO Roadside Garage (not real)', verified: true },
        ]
  );
  const [partners, setPartners] = useState([
    { email: 'delivery@demo.test', role: 'delivery', provider: 'DEMO Fuel Point', verified: true },
    { email: 'mechanic@demo.test', role: 'mechanic', provider: 'DEMO Roadside Garage', verified: true },
  ]);
  const [requests, setRequests] = useState(
    isSupabaseConfigured
      ? []
      : [
          { id: 'FRQ-DEMO-8421', service: 'petrol · 5 L', status: 'en_route', provider: 'DEMO Fuel Point' },
          { id: 'FRQ-DEMO-8429', service: 'tyre', status: 'submitted', provider: 'DEMO Roadside Garage' },
        ]
  );
  const [complaints, setComplaints] = useState(
    isSupabaseConfigured
      ? []
      : [{ id: 'CMP-101', body: 'Delayed ETA estimate on highway stretch (Demo)', resolved: false }]
  );
  const [payments, setPayments] = useState<
    { payment_id: string; request_id: string; method: string; status: string; tx_ref: string; amount_paise: number; created_at: string }[]
  >([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsErr, setPaymentsErr] = useState('');
  const [auditEntries, setAuditEntries] = useState(
    isSupabaseConfigured
      ? []
      : [
          'verify 10000000-...0001 true',
          'route FRQ-DEMO-8421 to 10000000-...0001',
          'assign FRQ-DEMO-8421 to delivery@demo.test',
          'request FRQ-DEMO-8421 en_route',
        ]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !session || session.role !== 'admin') return;
    void adminListCustomersRpc()
      .then((rows) =>
        setCustomers(rows.map((c) => ({ id: c.id, email: c.phone || c.id.slice(0, 8), name: c.full_name || 'Customer', role: c.role })))
      )
      .catch(() => {});
    void adminListProvidersRpc()
      .then((rows) => setSuppliers(rows.map((p) => ({ id: p.id, name: p.name, verified: p.verified }))))
      .catch(() => {});
    void adminListRequestsRpc()
      .then((rows) =>
        setRequests(
          rows.map((r) => ({
            id: r.id,
            service: `${r.service}${r.litres ? ` · ${r.litres} L` : ''}${r.payment_status ? ` · ${r.payment_status}` : ''}`,
            status: r.status,
            provider: r.provider_name || 'Unassigned',
          }))
        )
      )
      .catch(() => {});
    void adminListComplaintsRpc()
      .then((rows) => setComplaints(rows))
      .catch(() => {});
    void adminListAuditLogsRpc()
      .then((rows) => setAuditEntries(rows.map((a) => `${a.created_at.slice(0, 19)} · ${a.action}`)))
      .catch(() => {});
    void adminListPartnersRpc()
      .then((rows) =>
        setPartners(
          rows.map((p) => ({
            email: p.full_name || p.user_id.slice(0, 8),
            role: p.role,
            provider: p.provider_name,
            verified: p.verified,
          }))
        )
      )
      .catch(() => {});
    setPaymentsLoading(true);
    setPaymentsErr('');
    void adminListPaymentsRpc()
      .then((rows) => setPayments(rows))
      .catch((err) => setPaymentsErr(err instanceof Error ? err.message : 'Unable to load payments.'))
      .finally(() => setPaymentsLoading(false));
  }, [session]);

  if (!session || session.role !== 'admin') {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  const appendAudit = (entry: string) => {
    setAuditEntries((a) => [entry, ...a.slice(0, 14)]);
  };

  const links = [
    { to: '/admin', label: t.tabs.overview, end: true },
    { to: '/admin/customers', label: t.tabs.customers, end: false },
    { to: '/admin/suppliers', label: t.tabs.suppliers, end: false },
    { to: '/admin/partners', label: t.tabs.partners, end: false },
    { to: '/admin/requests', label: t.tabs.requests, end: false },
    { to: '/admin/complaints', label: t.tabs.complaints, end: false },
    { to: '/admin/audit', label: t.tabs.audit, end: false },
  ];

  return (
    <AdminCtx.Provider
      value={{
        customers,
        setCustomers,
        suppliers,
        setSuppliers,
        partners,
        setPartners,
        requests,
        setRequests,
        complaints,
        setComplaints,
        payments,
        paymentsLoading,
        paymentsErr,
        auditEntries,
        appendAudit,
      }}
    >
      <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: t.title }]}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-semibold text-white">{session.name}</span>
            <span className="font-mono text-slate-400">({session.email})</span>
          </div>
          <button
            onClick={() => logoutRole('admin')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300"
          >
            <LogOut className="w-3.5 h-3.5" />
            {authText.logout}
          </button>
        </div>

        <nav aria-label="Admin navigation" className="inline-flex p-1 rounded-2xl fr-glass gap-1 overflow-x-auto max-w-full">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `shrink-0 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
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
    </AdminCtx.Provider>
  );
}

export function AdminOverviewPage() {
  const { suppliers, requests, payments, paymentsLoading, paymentsErr, auditEntries } = useAdmin();
  const [chartFilter, setChartFilter] = useState<'all' | 'fuel' | 'roadside'>('all');
  const maxVal = 60;

  return (
    <FadeSlide className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Verified Demo Providers', val: suppliers.filter((s) => s.verified).length, icon: ShieldCheck },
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
            <h1 className="text-base font-bold text-white">AI Fuel & Roadside Demand Prediction (Simulated)</h1>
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
            <div key={d.hour} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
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

      <GlassCard className="p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Simulated Payments & COD Monitoring</h2>
          <DemoBadge label="SIMULATED LEDGER" />
        </div>
        {paymentsLoading ? (
          <p className="text-xs text-cyan-300">Loading payment records...</p>
        ) : paymentsErr ? (
          <p className="text-xs text-rose-400">{paymentsErr}</p>
        ) : payments.length === 0 ? (
          <p className="text-xs text-slate-400">No simulated payments recorded yet in this environment.</p>
        ) : (
          <div className="space-y-2">
            {payments.slice(0, 10).map((p) => (
              <div key={p.payment_id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap justify-between gap-2 text-xs">
                <span className="font-mono text-white uppercase">{p.method} · {p.status} · ₹{(p.amount_paise / 100).toFixed(2)}</span>
                <span className="font-mono text-cyan-300">{p.tx_ref}</span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </FadeSlide>
  );
}

export function AdminCustomersPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const { customers, setCustomers, appendAudit } = useAdmin();
  const [customerSearch, setCustomerSearch] = useState('');
  const filtered = customers.filter(
    (c) =>
      c.email.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.name.toLowerCase().includes(customerSearch.toLowerCase())
  );

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-bold text-white">{t.tabs.customers}</h1>
            <p className="text-xs text-slate-400">
              Trusted emergency contacts are private and never exposed to admins (0003).
            </p>
          </div>
          <input
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            placeholder="Search customer..."
            className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
          />
        </div>
        <div className="space-y-2.5">
          {filtered.map((c) => (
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
                onChange={async (e) => {
                  const role = e.target.value;
                  try {
                    await adminSetRoleRpc(c.id, role);
                    setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, role } : x)));
                    appendAudit(`role ${c.id} ${role}`);
                  } catch {
                    // retain previous role on RPC error
                  }
                }}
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
    </FadeSlide>
  );
}

export function AdminSuppliersPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const { suppliers, setSuppliers, appendAudit } = useAdmin();
  const [supErr, setSupErr] = useState('');

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-3">
        <h1 className="text-sm font-bold text-white">{t.tabs.suppliers}</h1>
        {supErr && <p className="text-xs text-rose-400">{supErr}</p>}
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
              onClick={async () => {
                setSupErr('');
                const next = !s.verified;
                try {
                  await adminSetVerifiedRpc(s.id, next);
                  setSuppliers((prev) => prev.map((x) => (x.id === s.id ? { ...x, verified: next } : x)));
                  appendAudit(`verify ${s.id} ${next}`);
                } catch (err) {
                  setSupErr(err instanceof Error ? err.message : 'Verification update failed.');
                }
              }}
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
    </FadeSlide>
  );
}

export function AdminPartnersPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const { partners, setPartners, appendAudit } = useAdmin();

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-3">
        <h1 className="text-sm font-bold text-white">{t.tabs.partners}</h1>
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
              onClick={() =>
                setPartners((prev) =>
                  prev.map((x) => {
                    if (x.email !== p.email) return x;
                    const next = !x.verified;
                    appendAudit(`partner verify ${p.email} ${next}`);
                    return { ...x, verified: next };
                  })
                )
              }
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
    </FadeSlide>
  );
}

export function AdminRequestsPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const { requests, setRequests, appendAudit } = useAdmin();

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-3">
        <h1 className="text-sm font-bold text-white">{t.tabs.requests}</h1>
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
              onClick={async () => {
                try {
                  await adminReleaseRpc(r.id);
                  setRequests((prev) =>
                    prev.map((x) => (x.id === r.id ? { ...x, status: 'submitted', provider: 'Unassigned' } : x))
                  );
                  appendAudit(`release ${r.id} (admin_release)`);
                } catch {
                  // retain existing request state on RPC error
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.release}
            </button>
          </div>
        ))}
      </GlassCard>
    </FadeSlide>
  );
}

export function AdminComplaintsPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const { complaints, setComplaints, appendAudit } = useAdmin();

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-3">
        <h1 className="text-sm font-bold text-white">{t.tabs.complaints}</h1>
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
              onClick={async () => {
                const next = !c.resolved;
                try {
                  await adminResolveComplaintRpc(c.id, next);
                  setComplaints((prev) => prev.map((x) => (x.id === c.id ? { ...x, resolved: next } : x)));
                  appendAudit(`${next ? 'resolve' : 'reopen'} complaint ${c.id}`);
                } catch {
                  // retain existing complaint state on RPC error
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 ${
                c.resolved ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200' : 'fr-cta-gradient text-white'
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
    </FadeSlide>
  );
}

export function AdminAuditPage() {
  const { lang } = useApp();
  const t = MODULE_TEXT[getModuleLang(lang)].admin;
  const { auditEntries } = useAdmin();
  const [auditQuery, setAuditQuery] = useState('');
  const filtered = auditEntries.filter((e) => e.toLowerCase().includes(auditQuery.toLowerCase()));

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-sm font-bold text-white">{t.tabs.audit}</h1>
          <input
            value={auditQuery}
            onChange={(e) => setAuditQuery(e.target.value)}
            placeholder="Filter audit logs..."
            className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
          />
        </div>
        <div className="space-y-2 font-mono text-[11px]">
          {filtered.map((entry, idx) => (
            <div key={`${entry}-${idx}`} className="px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-cyan-200 truncate">
              {entry}
            </div>
          ))}
        </div>
      </GlassCard>
    </FadeSlide>
  );
}
