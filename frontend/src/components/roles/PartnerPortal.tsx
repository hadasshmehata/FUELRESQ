import { useState } from 'react';
import { motion } from 'framer-motion';
import { Navigation, Wrench, CheckCircle2, Power, History, BarChart3 } from 'lucide-react';
import { GlassCard, DemoBadge } from '../ui/GlassCard';
import { AnimatedNumber, FadeSlide } from '../ui/MotionPrimitives';
import { RoleAuthGate, RoleSession } from '../auth/RoleAuthGate';
import { getModuleLang, MODULE_TEXT } from '../../i18n/moduleTranslations';

type PartnerTab = 'jobs' | 'profile' | 'history' | 'performance';
const PARTNER_STATES = ['accepted', 'en_route', 'arrived', 'completed'] as const;

interface HistoryJob {
  id: string;
  summary: string;
  status: string;
  payout: number;
}

export function PartnerPortal({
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
  const t = MODULE_TEXT[getModuleLang(lang)].partner;
  const [tab, setTab] = useState<PartnerTab>('jobs');
  const [onDuty, setOnDuty] = useState(true);
  const [jobState, setJobState] = useState<'pending_accept' | 'active' | 'declined'>('pending_accept');
  const [step, setStep] = useState(0);

  const [partnerName, setPartnerName] = useState('Vikram Nair');
  const [vehicleKit, setVehicleKit] = useState('Two-Wheeler + Portable Fuel/Tyre Kit');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [history, setHistory] = useState<HistoryJob[]>([
    { id: 'FRQ-DEMO-8410', summary: 'petrol · 5 L', status: 'completed', payout: 250 },
    { id: 'FRQ-DEMO-8380', summary: 'tyre', status: 'completed', payout: 300 },
  ]);

  const advanceStatus = () => {
    const next = Math.min(PARTNER_STATES.length - 1, step + 1);
    setStep(next);
    if (next === PARTNER_STATES.length - 1) {
      setHistory((prev) =>
        prev.some((h) => h.id === 'FRQ-DEMO-8421')
          ? prev
          : [{ id: 'FRQ-DEMO-8421', summary: 'petrol · 5 L', status: 'completed', payout: 250 }, ...prev]
      );
    }
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    if (partnerName.trim().length < 2) {
      setProfileErr('Partner name must be at least 2 characters.');
      return;
    }
    setProfileMsg('Partner profile updated (Simulated).');
  };

  const totalEarnings = 4300 + history.reduce((sum, h) => sum + h.payout, 0);

  return (
    <RoleAuthGate
      portalRole="partner"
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
                ['jobs', t.tabs.jobs],
                ['profile', t.tabs.profile],
                ['history', t.tabs.history],
                ['performance', t.tabs.performance],
              ] as [PartnerTab, string][]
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
                    layoutId="partner-subtab"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-xl fr-glass-active"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>

          <button
            onClick={() => setOnDuty(!onDuty)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 ${
              onDuty
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {onDuty ? t.available : t.unavailable}
          </button>
        </div>

        {tab === 'jobs' && (
          <GlassCard className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Assigned Job · #FRQ-DEMO-8421</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Server-enforced transitions: accepted → en_route → arrived → completed
                </p>
              </div>
              <DemoBadge label="PARTNER SIM" />
            </div>

            {jobState === 'declined' ? (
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
                  <p className="text-xs text-slate-400 mt-1">
                    Assigned by DEMO Fuel Point (not real)
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setJobState('active')}
                    className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
                  >
                    {t.acceptJob}
                  </button>
                  <button
                    onClick={() => setJobState('declined')}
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
                        idx <= step
                          ? 'fr-glass-active text-white'
                          : 'bg-white/[0.02] border-white/10 text-slate-500'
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
                    <span className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-200">
                      Job Completed (Simulated)
                    </span>
                  )}
                </div>
              </>
            )}
          </GlassCard>
        )}

        {tab === 'profile' && (
          <GlassCard className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-cyan-300" />
                <h3 className="text-base font-bold text-white">{t.tabs.profile}</h3>
              </div>
              <span className="text-xs font-semibold text-emerald-300">Verified (DEMO)</span>
            </div>

            <form onSubmit={saveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Partner Name</label>
                <input
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Vehicle / Equipment</label>
                <input
                  value={vehicleKit}
                  onChange={(e) => setVehicleKit(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
                >
                  Save Partner Profile
                </button>
                {profileMsg && <span className="text-xs text-emerald-300">{profileMsg}</span>}
                {profileErr && <span className="text-xs text-rose-400">{profileErr}</span>}
              </div>
            </form>
          </GlassCard>
        )}

        {tab === 'history' && (
          <GlassCard className="p-6 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-300" />
              <h3 className="text-sm font-bold text-white">{t.tabs.history}</h3>
            </div>
            <div className="space-y-2 text-xs font-mono">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex justify-between"
                >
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
        )}

        {tab === 'performance' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
          </div>
        )}
      </FadeSlide>
    </RoleAuthGate>
  );
}
