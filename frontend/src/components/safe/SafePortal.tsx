import { useState } from 'react';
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
import { GlassCard, DemoBadge } from '../ui/GlassCard';
import { FadeSlide } from '../ui/MotionPrimitives';
import { ActionModal } from '../modals/ActionModal';
import { getModuleLang, MODULE_TEXT } from '../../i18n/moduleTranslations';

interface ContactItem {
  id: string;
  name: string;
  phone: string;
}

export function SafePortal({ lang }: { lang: string }) {
  const s = MODULE_TEXT[getModuleLang(lang)].safe;

  const [sosTriggered, setSosTriggered] = useState(false);
  const [sosConfirmOpen, setSosConfirmOpen] = useState(false);
  const [sosTimestamp, setSosTimestamp] = useState<string | null>(null);

  const [liveShare, setLiveShare] = useState(true);
  const [journeyShare, setJourneyShare] = useState(true);
  const [autoNotify, setAutoNotify] = useState(true);
  const [soloWomenMode, setSoloWomenMode] = useState(true);
  const [journeyCopied, setJourneyCopied] = useState(false);

  const [contacts, setContacts] = useState<ContactItem[]>([
    { id: 'c1', name: 'Ananya Sharma (Primary)', phone: '+91 98480 11410' },
    { id: 'c2', name: 'Rohan Verma', phone: '+91 97012 33822' },
  ]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cErr, setCErr] = useState('');

  const [incidentText, setIncidentText] = useState('');
  const [incidentErr, setIncidentErr] = useState('');
  const [incidents, setIncidents] = useState<{ id: string; text: string; time: string }[]>([]);

  const openAddContact = () => {
    setEditingId(null);
    setCName('');
    setCPhone('');
    setCErr('');
    setModalOpen(true);
  };

  const openEditContact = (item: ContactItem) => {
    setEditingId(item.id);
    setCName(item.name);
    setCPhone(item.phone);
    setCErr('');
    setModalOpen(true);
  };

  const saveContact = () => {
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
    if (editingId) {
      setContacts((prev) =>
        prev.map((c) => (c.id === editingId ? { ...c, name: n, phone: p } : c))
      );
    } else {
      setContacts((prev) => [...prev, { id: `c-${Date.now()}`, name: n, phone: p }]);
    }
    setModalOpen(false);
  };

  const confirmSos = () => {
    setSosTriggered(true);
    setSosTimestamp(new Date().toLocaleTimeString());
    setSosConfirmOpen(false);
  };

  const submitIncident = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = incidentText.trim();
    if (trimmed.length < 5 || trimmed.length > 2000) {
      setIncidentErr('Incident report must be between 5 and 2000 characters (FR-05).');
      return;
    }
    setIncidentErr('');
    setIncidents((prev) => [
      { id: `INC-${Date.now().toString().slice(-4)}`, text: trimmed, time: 'Just now' },
      ...prev,
    ]);
    setIncidentText('');
  };

  return (
    <FadeSlide className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* SOS Trigger & Emergency Guidance */}
        <GlassCard className="lg:col-span-6 p-6 border-rose-500/25 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-300">
              <ShieldAlert className="w-5 h-5" />
              <div>
                <h2 className="text-lg font-bold text-white">{s.title}</h2>
                <p className="text-xs text-slate-400">{s.subtitle}</p>
              </div>
            </div>
            <DemoBadge label="SIMULATED SOS" />
          </div>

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
            {sosTriggered && sosTimestamp && (
              <p className="text-xs text-emerald-300 mt-3">
                Simulated alert logged at {sosTimestamp} · {contacts.length} contact(s) notified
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

          <div className="pt-3 border-t border-white/10">
            <h3 className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5 mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              {s.guidanceTitle}
            </h3>
            <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
              <li>Move vehicle to shoulder, switch on hazard lights, and stay inside if unsafe.</li>
              <li>Verify partner identity & vehicle number in-app before opening doors.</li>
              <li>In immediate danger, always dial 112 directly.</li>
            </ul>
          </div>
        </GlassCard>

        {/* Consent, Journey Sharing & Trusted Contacts */}
        <GlassCard className="lg:col-span-6 p-6 space-y-5">
          <h3 className="text-base font-bold text-white">Safety Settings & Consent</h3>

          <div className="space-y-2.5">
            {[
              {
                icon: MapPin,
                label: s.consentSharing,
                sub: 'Only shared when you explicitly enable',
                value: liveShare,
                toggle: () => setLiveShare(!liveShare),
              },
              {
                icon: Share2,
                label: s.journeySharing,
                sub: 'Share active assistance ETA with family',
                value: journeyShare,
                toggle: () => setJourneyShare(!journeyShare),
              },
              {
                icon: Bell,
                label: s.autoNotify,
                sub: 'Automatic trusted-contact alerts on status changes',
                value: autoNotify,
                toggle: () => setAutoNotify(!autoNotify),
              },
              {
                icon: Lock,
                label: s.soloWomen,
                sub: 'Priority verification & arrival check-in',
                value: soloWomenMode,
                toggle: () => setSoloWomenMode(!soloWomenMode),
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.label}
                  className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-cyan-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{row.label}</p>
                      <p className="text-[11px] text-slate-400 truncate">{row.sub}</p>
                    </div>
                  </div>
                  <button
                    onClick={row.toggle}
                    aria-pressed={row.value}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border shrink-0 ${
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

          {journeyShare && (
            <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-cyan-200 truncate">
                https://fuelresq.demo/safe/track/DEMO-8421
              </span>
              <button
                onClick={() => {
                  setJourneyCopied(true);
                  setTimeout(() => setJourneyCopied(false), 1800);
                }}
                className="px-2.5 py-1 rounded-lg bg-cyan-400/20 text-[11px] font-semibold text-white shrink-0"
              >
                {journeyCopied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          )}

          {/* Trusted Contacts CRUD */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-cyan-300" />
                {s.contactsTitle} ({contacts.length})
              </span>
              <button
                onClick={openAddContact}
                className="px-2.5 py-1 rounded-lg bg-cyan-400/15 border border-cyan-400/35 text-[11px] font-semibold text-cyan-200 inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                {s.addContact}
              </button>
            </div>
            {contacts.length === 0 ? (
              <p className="text-xs text-slate-400 p-3 rounded-xl bg-white/[0.02] border border-white/10">
                No trusted contacts added yet.
              </p>
            ) : (
              <div className="space-y-2">
                {contacts.map((c) => (
                  <div
                    key={c.id}
                    className="px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-white block truncate">{c.name}</span>
                      <span className="text-[11px] font-mono text-slate-400">{c.phone}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        aria-label={`Edit ${c.name}`}
                        onClick={() => openEditContact(c)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        aria-label={`Delete ${c.name}`}
                        onClick={() => setContacts((prev) => prev.filter((item) => item.id !== c.id))}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Incident Reporting */}
      <GlassCard className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-300" />
          <h3 className="text-sm font-bold text-white">{s.incidentTitle}</h3>
        </div>
        <form onSubmit={submitIncident} className="space-y-3">
          <textarea
            rows={2}
            value={incidentText}
            onChange={(e) => setIncidentText(e.target.value)}
            placeholder={s.incidentPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          {incidentErr && <p className="text-xs text-rose-400">{incidentErr}</p>}
          <button
            type="submit"
            className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
          >
            {s.submitIncident}
          </button>
        </form>
        {incidents.length > 0 && (
          <div className="space-y-2 pt-2">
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
          </div>
        )}
      </GlassCard>

      {/* SOS Confirmation Modal */}
      <ActionModal
        open={sosConfirmOpen}
        title={s.sosConfirmTitle}
        onClose={() => setSosConfirmOpen(false)}
      >
        <p className="text-xs text-slate-300 leading-relaxed">{s.sosConfirmBody}</p>
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => setSosConfirmOpen(false)}
            className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300"
          >
            Cancel
          </button>
          <button
            onClick={confirmSos}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
          >
            {s.sosConfirmBtn}
          </button>
        </div>
      </ActionModal>

      {/* Add/Edit Contact Modal */}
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Phone</label>
            <input
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="e.g. +91 98480 11223"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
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
