import { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, Outlet, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldAlert,
  PhoneCall,
  Users,
  MapPin,
  Lock,
  CheckCircle2,
  Plus,
  Trash2,
  Pencil,
  Share2,
  Bell,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard, DemoBadge } from '../components/ui/GlassCard';
import { FadeSlide } from '../components/ui/MotionPrimitives';
import { ActionModal } from '../components/modals/ActionModal';
import { useApp } from '../context/AppContext';
import { getModuleLang, MODULE_TEXT } from '../i18n/moduleTranslations';
import {
  triggerSosRpc,
  submitComplaintRpc,
  createJourneyShareRpc,
  revokeJourneyShareRpc,
  fetchTrustedContactsRpc,
  addTrustedContactRpc,
  updateTrustedContactRpc,
  deleteTrustedContactRpc,
  fetchSafetyPrefsRpc,
  upsertSafetyPrefsRpc,
  listMyJourneySharesRpc,
  getPublicJourneyShareRpc,
} from '../lib/db';
import { isSupabaseConfigured } from '../lib/supabase';

interface ContactItem {
  id: string;
  name: string;
  phone: string;
}

interface SafeState {
  contacts: ContactItem[];
  setContacts: React.Dispatch<React.SetStateAction<ContactItem[]>>;
  sosTriggered: boolean;
  setSosTriggered: (v: boolean) => void;
  sosTimestamp: string | null;
  setSosTimestamp: (v: string | null) => void;
  liveShare: boolean;
  setLiveShare: (v: boolean) => void;
  journeyShare: boolean;
  setJourneyShare: (v: boolean) => void;
  autoNotify: boolean;
  setAutoNotify: (v: boolean) => void;
  soloWomenMode: boolean;
  setSoloWomenMode: (v: boolean) => void;
  incidents: { id: string; text: string; time: string }[];
  setIncidents: React.Dispatch<React.SetStateAction<{ id: string; text: string; time: string }[]>>;
}

const SafeCtx = createContext<SafeState | null>(null);
function useSafe() {
  const ctx = useContext(SafeCtx);
  if (!ctx) throw new Error('useSafe must be used inside SafeLayout');
  return ctx;
}

export function SafeLayout() {
  const { lang } = useApp();
  const s = MODULE_TEXT[getModuleLang(lang)].safe;
  const [contacts, setContacts] = useState<ContactItem[]>(
    isSupabaseConfigured
      ? []
      : [
          { id: 'c1', name: 'Ananya Sharma (Primary)', phone: '+91 98480 11410' },
          { id: 'c2', name: 'Rohan Verma', phone: '+91 97012 33822' },
        ]
  );
  const [sosTriggered, setSosTriggered] = useState(false);
  const [sosTimestamp, setSosTimestamp] = useState<string | null>(null);
  const [liveShare, setLiveShare] = useState(false);
  const [journeyShare, setJourneyShare] = useState(false);
  const [autoNotify, setAutoNotify] = useState(true);
  const [soloWomenMode, setSoloWomenMode] = useState(true);
  const [incidents, setIncidents] = useState<{ id: string; text: string; time: string }[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchTrustedContactsRpc()
      .then((rows) => setContacts(rows))
      .catch(() => {
        // retain empty when unauthenticated
      });
    void fetchSafetyPrefsRpc()
      .then((prefs) => {
        if (prefs) {
          setLiveShare(prefs.live_share);
          setAutoNotify(prefs.auto_notify);
          setSoloWomenMode(prefs.solo_women_mode);
        }
      })
      .catch(() => {
        // ignore if unauthenticated
      });
  }, []);

  const links = [
    { to: '/safe', label: 'SOS & Guidance', end: true },
    { to: '/safe/contacts', label: s.contactsTitle, end: false },
    { to: '/safe/sharing', label: 'Location & Settings', end: false },
    { to: '/safe/incidents', label: 'Incident Report', end: false },
  ];

  return (
    <SafeCtx.Provider
      value={{
        contacts,
        setContacts,
        sosTriggered,
        setSosTriggered,
        sosTimestamp,
        setSosTimestamp,
        liveShare,
        setLiveShare,
        journeyShare,
        setJourneyShare,
        autoNotify,
        setAutoNotify,
        soloWomenMode,
        setSoloWomenMode,
        incidents,
        setIncidents,
      }}
    >
      <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: s.title }]}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-300" />
            <div>
              <h1 className="text-lg font-bold text-white">{s.title}</h1>
              <p className="text-xs text-slate-400">{s.subtitle}</p>
            </div>
          </div>
          <DemoBadge label="SIMULATED SOS" />
        </div>

        <nav aria-label="SAFE navigation" className="inline-flex p-1 rounded-2xl fr-glass gap-1 overflow-x-auto max-w-full">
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
    </SafeCtx.Provider>
  );
}

export function SafeSosPage() {
  const { lang } = useApp();
  const s = MODULE_TEXT[getModuleLang(lang)].safe;
  const { contacts, sosTriggered, setSosTriggered, sosTimestamp, setSosTimestamp } = useSafe();
  const [sosConfirmOpen, setSosConfirmOpen] = useState(false);
  const [sosErr, setSosErr] = useState('');
  const [sosLocLabel, setSosLocLabel] = useState('');

  const confirmSos = async () => {
    setSosErr('');
    try {
      let lat: number | null = null;
      let lng: number | null = null;
      let locNote = 'Location unavailable (GPS permission not granted)';
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 })
          );
          lat = Number(pos.coords.latitude.toFixed(5));
          lng = Number(pos.coords.longitude.toFixed(5));
          locNote = `GPS ${lat}, ${lng}`;
        } catch {
          // keep null and explicit unavailable note
        }
      }
      await triggerSosRpc(lat, lng, locNote);
      setSosLocLabel(locNote);
      setSosTriggered(true);
      setSosTimestamp(new Date().toLocaleTimeString());
      setSosConfirmOpen(false);
    } catch (err) {
      setSosErr(err instanceof Error ? err.message : 'Unable to log SOS alert.');
      setSosConfirmOpen(false);
    }
  };

  return (
    <FadeSlide className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <GlassCard className="lg:col-span-7 p-6 border-rose-500/25 space-y-5">
        <p className="text-xs text-slate-300 leading-relaxed p-3 rounded-xl bg-rose-500/10 border border-rose-400/25">
          {s.disclaimer}
        </p>

        <div className="py-4 flex flex-col items-center justify-center">
          <div className="relative">
            {!sosTriggered && (
              <motion.span
                animate={{ scale: [1, 1.25, 1], opacity: [0.4, 0, 0.4] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 rounded-full bg-rose-500/30"
              />
            )}
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => (sosTriggered ? setSosTriggered(false) : setSosConfirmOpen(true))}
              className={`relative w-36 h-36 rounded-full flex flex-col items-center justify-center font-bold text-white border-2 transition-colors ${
                sosTriggered
                  ? 'bg-emerald-600/90 border-emerald-300 shadow-[0_0_40px_rgba(16,185,129,0.45)]'
                  : 'bg-rose-600/90 border-rose-300 shadow-[0_0_45px_rgba(244,63,94,0.45)]'
              }`}
            >
              {sosTriggered ? (
                <>
                  <CheckCircle2 className="w-8 h-8 mb-1" />
                  <span className="text-xs text-center px-2">{s.sosActive}</span>
                  <span className="text-[10px] font-normal opacity-80 mt-0.5">{s.sosReset}</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-8 h-8 mb-1" />
                  <span className="text-base tracking-wide">{s.sosBtn}</span>
                  <span className="text-[10px] font-normal opacity-80">Simulated Alert</span>
                </>
              )}
            </motion.button>
          </div>
          {sosErr && (
            <p className="text-xs text-rose-300 mt-3 text-center">{sosErr}</p>
          )}
          {sosTriggered && sosTimestamp && (
            <p className="text-xs text-emerald-300 mt-3 text-center">
              SOS Alert Logged (Simulated) at {sosTimestamp} · {sosLocLabel} · {contacts.length} saved contact(s) listed (SMS/Push gateway not connected — dial 112 in emergencies)
            </p>
          )}
        </div>

        <a
          href="tel:112"
          className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center gap-2 text-xs font-semibold text-white"
        >
          <PhoneCall className="w-4 h-4 text-rose-300" />
          {s.call112}
        </a>
      </GlassCard>

      <GlassCard className="lg:col-span-5 p-6 space-y-3">
        <h2 className="text-sm font-bold text-cyan-300 flex items-center gap-1.5">
          <BookOpen className="w-4 h-4" />
          {s.guidanceTitle}
        </h2>
        <ul className="text-xs text-slate-300 space-y-2 list-disc list-inside leading-relaxed">
          <li>Move vehicle to shoulder, switch on hazard lights, and stay inside if unsafe.</li>
          <li>Verify partner identity & vehicle number in-app before opening doors.</li>
          <li>In immediate danger, always dial 112 directly.</li>
        </ul>
      </GlassCard>

      <ActionModal
        open={sosConfirmOpen}
        title={s.sosConfirmTitle}
        onClose={() => setSosConfirmOpen(false)}
      >
        <p className="text-xs text-slate-300 leading-relaxed">{s.sosConfirmBody}</p>
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => setSosConfirmOpen(false)}
            className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300"
          >
            Cancel
          </button>
          <button
            onClick={() => void confirmSos()}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
          >
            {s.sosConfirmBtn}
          </button>
        </div>
      </ActionModal>
    </FadeSlide>
  );
}

export function SafeContactsPage() {
  const { lang } = useApp();
  const s = MODULE_TEXT[getModuleLang(lang)].safe;
  const { contacts, setContacts } = useSafe();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cErr, setCErr] = useState('');

  const openAdd = () => {
    setEditingId(null);
    setCName('');
    setCPhone('');
    setCErr('');
    setModalOpen(true);
  };

  const openEdit = (c: ContactItem) => {
    setEditingId(c.id);
    setCName(c.name);
    setCPhone(c.phone);
    setCErr('');
    setModalOpen(true);
  };

  const saveContact = async () => {
    const n = cName.trim();
    const p = cPhone.trim();
    if (n.length < 1 || n.length > 100) {
      setCErr('Contact name must be 1–100 characters (FR-05).');
      return;
    }
    if (p.length < 3 || p.length > 20) {
      setCErr('Phone must be 3–20 characters (FR-05).');
      return;
    }
    try {
      if (editingId) {
        await updateTrustedContactRpc(editingId, n, p);
        setContacts((prev) => prev.map((c) => (c.id === editingId ? { ...c, name: n, phone: p } : c)));
      } else {
        const created = await addTrustedContactRpc(n, p);
        setContacts((prev) => [...prev, created]);
      }
      setModalOpen(false);
    } catch (err) {
      setCErr(err instanceof Error ? err.message : 'Unable to save contact.');
    }
  };

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-300" />
            {s.contactsTitle} ({contacts.length})
          </span>
          <button
            onClick={openAdd}
            className="px-3 py-1.5 rounded-xl bg-cyan-400/15 border border-cyan-400/35 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            {s.addContact}
          </button>
        </div>

        <div className="space-y-2.5">
          {contacts.map((c) => (
            <div
              key={c.id}
              className="px-4 py-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-medium text-white">{c.name}</p>
                <p className="text-xs font-mono text-slate-400">{c.phone}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  aria-label={`Edit ${c.name}`}
                  onClick={() => openEdit(c)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  aria-label={`Delete ${c.name}`}
                  onClick={async () => {
                    try {
                      await deleteTrustedContactRpc(c.id);
                      setContacts((prev) => prev.filter((item) => item.id !== c.id));
                    } catch {
                      // preserve contact on DB failure
                    }
                  }}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      <ActionModal
        open={modalOpen}
        title={editingId ? s.editContact : s.addContact}
        onClose={() => setModalOpen(false)}
      >
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Name</label>
            <input
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="e.g. Priya Rao"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Phone</label>
            <input
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="e.g. +91 98480 11223"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
            />
          </div>
          {cErr && <p className="text-xs text-rose-400">{cErr}</p>}
          <button
            onClick={saveContact}
            className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
          >
            Save Contact
          </button>
        </div>
      </ActionModal>
    </FadeSlide>
  );
}

export function SafeSharingPage() {
  const { lang } = useApp();
  const s = MODULE_TEXT[getModuleLang(lang)].safe;
  const {
    liveShare,
    setLiveShare,
    journeyShare,
    setJourneyShare,
    autoNotify,
    setAutoNotify,
    soloWomenMode,
    setSoloWomenMode,
  } = useSafe();
  const [journeyCopied, setJourneyCopied] = useState(false);
  const [shareErr, setShareErr] = useState('');
  const [prefsErr, setPrefsErr] = useState('');
  const [shareId, setShareId] = useState<string>('local-share');
  const [shareToken, setShareToken] = useState<string>(() => crypto.randomUUID());

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void listMyJourneySharesRpc()
      .then((shares) => {
        const active = shares.find((sh) => !sh.revoked && Date.parse(sh.expires_at) > Date.now());
        if (active) {
          setShareId(active.id);
          setShareToken(active.token);
          setJourneyShare(true);
        }
      })
      .catch(() => {});
  }, [setJourneyShare]);

  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/safe/share/${shareToken}`;

  const toggleJourneyShare = async () => {
    setShareErr('');
    if (!journeyShare) {
      try {
        const created = await createJourneyShareRpc();
        if (created) {
          setShareId(created.id);
          setShareToken(created.token);
        }
        setJourneyShare(true);
      } catch (err) {
        setShareErr(err instanceof Error ? err.message : 'Unable to start journey sharing.');
        setJourneyShare(false);
      }
    } else {
      try {
        await revokeJourneyShareRpc(shareId);
        setJourneyShare(false);
      } catch (err) {
        setShareErr(err instanceof Error ? err.message : 'Unable to revoke journey share.');
      }
    }
  };

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Safety Settings & Consent</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              icon: MapPin,
              label: s.consentSharing,
              value: liveShare,
              toggle: async () => {
                setPrefsErr('');
                const prev = liveShare;
                const next = !liveShare;
                setLiveShare(next);
                try {
                  await upsertSafetyPrefsRpc({ live_share: next, auto_notify: autoNotify, solo_women_mode: soloWomenMode });
                } catch (err) {
                  setLiveShare(prev);
                  setPrefsErr(err instanceof Error ? err.message : 'Unable to save preference.');
                }
              },
            },
            { icon: Share2, label: s.journeySharing, value: journeyShare, toggle: () => void toggleJourneyShare() },
            {
              icon: Bell,
              label: s.autoNotify,
              value: autoNotify,
              toggle: async () => {
                setPrefsErr('');
                const prev = autoNotify;
                const next = !autoNotify;
                setAutoNotify(next);
                try {
                  await upsertSafetyPrefsRpc({ live_share: liveShare, auto_notify: next, solo_women_mode: soloWomenMode });
                } catch (err) {
                  setAutoNotify(prev);
                  setPrefsErr(err instanceof Error ? err.message : 'Unable to save preference.');
                }
              },
            },
            {
              icon: Lock,
              label: s.soloWomen,
              value: soloWomenMode,
              toggle: async () => {
                setPrefsErr('');
                const prev = soloWomenMode;
                const next = !soloWomenMode;
                setSoloWomenMode(next);
                try {
                  await upsertSafetyPrefsRpc({ live_share: liveShare, auto_notify: autoNotify, solo_women_mode: next });
                } catch (err) {
                  setSoloWomenMode(prev);
                  setPrefsErr(err instanceof Error ? err.message : 'Unable to save preference.');
                }
              },
            },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-cyan-300" />
                  <span className="text-xs font-semibold text-white">{row.label}</span>
                </div>
                <button
                  onClick={row.toggle}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    row.value
                      ? 'bg-cyan-400/20 border-cyan-400/40 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {row.value ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
        </div>

        {prefsErr && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
            {prefsErr}
          </div>
        )}

        {shareErr && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
            {shareErr}
          </div>
        )}

        {journeyShare && (
          <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono text-cyan-200 truncate">
              {shareUrl}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(shareUrl);
                  }
                  setJourneyCopied(true);
                  setTimeout(() => setJourneyCopied(false), 1800);
                }}
                className="px-3 py-1 rounded-lg bg-cyan-400/20 text-xs font-semibold text-white"
              >
                {journeyCopied ? 'Copied!' : 'Copy Link'}
              </button>
              <button
                onClick={async () => {
                  setShareErr('');
                  try {
                    await revokeJourneyShareRpc(shareId);
                    const created = await createJourneyShareRpc();
                    if (created) {
                      setShareId(created.id);
                      setShareToken(created.token);
                      return;
                    }
                    setShareId('local-share');
                    setShareToken(crypto.randomUUID());
                  } catch (err) {
                    setShareErr(err instanceof Error ? err.message : 'Unable to rotate share token.');
                  }
                }}
                className="px-3 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-xs font-semibold text-rose-200"
              >
                Revoke & Rotate
              </button>
            </div>
          </div>
        )}
      </GlassCard>
    </FadeSlide>
  );
}

export function SafeIncidentsPage() {
  const { lang } = useApp();
  const s = MODULE_TEXT[getModuleLang(lang)].safe;
  const { incidents, setIncidents } = useSafe();
  const [incidentText, setIncidentText] = useState('');
  const [incidentErr, setIncidentErr] = useState('');

  const submitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = incidentText.trim();
    if (trimmed.length < 5 || trimmed.length > 2000) {
      setIncidentErr('Incident report must be between 5 and 2000 characters (FR-05).');
      return;
    }
    setIncidentErr('');
    try {
      await submitComplaintRpc(trimmed);
      setIncidents((prev) => [
        { id: `INC-${Date.now().toString().slice(-4)}`, text: trimmed, time: 'Just now' },
        ...prev,
      ]);
      setIncidentText('');
    } catch (err) {
      setIncidentErr(err instanceof Error ? err.message : 'Failed to submit incident.');
    }
  };

  return (
    <FadeSlide>
      <GlassCard className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-300" />
          <h2 className="text-base font-bold text-white">{s.incidentTitle}</h2>
        </div>
        <form onSubmit={(e) => void submitIncident(e)} className="space-y-3">
          <textarea
            rows={3}
            value={incidentText}
            onChange={(e) => setIncidentText(e.target.value)}
            placeholder={s.incidentPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500"
          />
          {incidentErr && <p className="text-xs text-rose-400">{incidentErr}</p>}
          <button
            type="submit"
            className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
          >
            {s.submitIncident}
          </button>
        </form>
        {incidents.map((inc) => (
          <div
            key={inc.id}
            className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-100 flex justify-between gap-3"
          >
            <span>
              <strong className="font-mono">{inc.id}:</strong> {inc.text}
            </span>
            <span className="text-[11px] text-amber-300 shrink-0">{inc.time}</span>
          </div>
        ))}
      </GlassCard>
    </FadeSlide>
  );
}

export function PublicSharePage() {
  const { token } = useParams<{ token: string }>();
  const [status, setStatus] = useState<'loading' | 'active' | 'inactive' | 'error'>('loading');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('inactive');
      return;
    }
    if (!isSupabaseConfigured) {
      setStatus('inactive');
      return;
    }
    void getPublicJourneyShareRpc(token)
      .then((res) => {
        if (res && res.active) {
          setStatus('active');
          setExpiresAt(res.expires_at);
        } else {
          setStatus('inactive');
        }
      })
      .catch((e) => {
        setStatus('error');
        setErr(e instanceof Error ? e.message : 'Unable to validate share token.');
      });
  }, [token]);

  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: 'Journey Share Verification' }]}>
      <FadeSlide>
        <GlassCard className="p-6 max-w-lg mx-auto space-y-3 text-xs">
          <h1 className="text-base font-bold text-white">FUELRESQ Safe Journey Share</h1>
          <p className="text-slate-400">
            Privacy-protected verification: no customer identity, phone number, or private request details are exposed.
          </p>
          {status === 'loading' && <p className="text-cyan-300">Validating share token...</p>}
          {status === 'active' && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
              Share link is <strong>ACTIVE</strong>
              {expiresAt ? ` · Expires at ${new Date(expiresAt).toLocaleString()}` : ''}.
            </div>
          )}
          {status === 'inactive' && (
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200">
              This journey share link is expired, revoked, or unavailable.
            </div>
          )}
          {status === 'error' && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200">
              {err}
            </div>
          )}
        </GlassCard>
      </FadeSlide>
    </PageShell>
  );
}
