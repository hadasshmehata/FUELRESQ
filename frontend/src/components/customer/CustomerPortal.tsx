import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Fuel,
  Wrench,
  MapPin,
  Clock,
  CheckCircle2,
  Navigation,
  Car,
  Sparkles,
  BatteryCharging,
  Disc,
  Truck,
  Wifi,
  WifiOff,
  MessageSquare,
  Plus,
  Trash2,
  UserCircle2,
  Star,
  XCircle,
} from 'lucide-react';
import { DemoBadge, GlassCard, RadioOptionCard } from '../ui/GlassCard';
import { FadeSlide, FR_EASE, SplitMetric } from '../ui/MotionPrimitives';
import { DEMO_PROVIDERS, DEMO_VEHICLES, SUPPORTED_LANGUAGES } from '../../data/demoData';
import { LangCode, TranslationSet } from '../../i18n/translations';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { ActionModal } from '../modals/ActionModal';
import { ChatDrawer } from '../modals/ChatDrawer';
import { ReviewModal } from '../modals/ReviewModal';

type CustomerTab = 'home' | 'fuel' | 'roadside' | 'track' | 'profile';

const STATUS_STEPS = ['submitted', 'accepted', 'en_route', 'arrived', 'completed'] as const;

interface VehicleItem {
  id: string;
  label: string;
  kind: string;
  fuel: string;
}

export function CustomerPortal({
  t,
  lang,
  onLangChange,
}: {
  t: TranslationSet;
  lang: LangCode;
  onLangChange: (l: LangCode) => void;
}) {
  const online = useNetworkStatus();
  const [tab, setTab] = useState<CustomerTab>('home');
  const [fuelType, setFuelType] = useState<'petrol' | 'diesel'>('petrol');
  const [litres, setLitres] = useState<number>(5);
  const [roadsideType, setRoadsideType] = useState<'breakdown' | 'tyre' | 'battery' | 'towing'>('tyre');
  const [roadsideNotes, setRoadsideNotes] = useState('');

  const [vehicles, setVehicles] = useState<VehicleItem[]>(DEMO_VEHICLES);
  const [selectedVehicle, setSelectedVehicle] = useState(DEMO_VEHICLES[0].id);
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [newReg, setNewReg] = useState('');
  const [newKind, setNewKind] = useState('Car · Petrol');
  const [vehicleErr, setVehicleErr] = useState('');

  const [scheduled, setScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [scheduleErr, setScheduleErr] = useState('');

  const [profileName, setProfileName] = useState(() => localStorage.getItem('fr_name') || 'Aarav Rao');
  const [profilePhone, setProfilePhone] = useState(() => localStorage.getItem('fr_phone') || '+91 98480 12345');
  const [profileSaved, setProfileSaved] = useState(false);

  const [submittedRequest, setSubmittedRequest] = useState<{
    id: string;
    service: string;
    provider: string;
    vehicle: string;
    eta: string;
  } | null>(null);
  const [statusIdx, setStatusIdx] = useState(2);
  const [cancelled, setCancelled] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submittedReview, setSubmittedReview] = useState<string | null>(null);

  const [progressPct, setProgressPct] = useState(38);
  useEffect(() => {
    if (tab !== 'track' || cancelled) return;
    const timer = setInterval(() => {
      setProgressPct((prev) => (prev >= 94 ? 22 : prev + 3));
    }, 1200);
    return () => clearInterval(timer);
  }, [tab, cancelled]);

  const activeVehicleObj = vehicles.find((v) => v.id === selectedVehicle) || vehicles[0];
  const estimatedAmount = fuelType === 'petrol' ? litres * 105 : litres * 94;

  const handleAddVehicle = () => {
    const trimmed = newReg.trim().toUpperCase();
    if (trimmed.length < 2 || trimmed.length > 32) {
      setVehicleErr('Registration must be between 2 and 32 characters (FR-05).');
      return;
    }
    const created: VehicleItem = {
      id: `v-${Date.now()}`,
      label: trimmed,
      kind: newKind,
      fuel: newKind.toLowerCase().includes('diesel') ? 'diesel' : 'petrol',
    };
    setVehicles((prev) => [...prev, created]);
    setSelectedVehicle(created.id);
    setNewReg('');
    setVehicleErr('');
    setVehicleModalOpen(false);
  };

  const submitDemoRequest = (service: string, providerName: string, eta: string) => {
    if (scheduled) {
      if (!scheduledAt || new Date(scheduledAt).getTime() <= Date.now()) {
        setScheduleErr('Scheduled time must be in the future (FR-07).');
        return;
      }
    }
    setScheduleErr('');
    setCancelled(false);
    setSubmittedReview(null);
    setSubmittedRequest({
      id: 'FRQ-DEMO-8421',
      service,
      provider: providerName,
      vehicle: activeVehicleObj?.label || 'Unassigned',
      eta,
    });
    setStatusIdx(0);
    setTab('track');
  };

  const saveProfile = () => {
    localStorage.setItem('fr_name', profileName);
    localStorage.setItem('fr_phone', profilePhone);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Offline Banner */}
      {!online && (
        <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 flex items-center gap-2.5">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            You are offline. Requests cannot be dispatched until connectivity returns. Official
            emergency helpline: <strong>112</strong>.
          </span>
        </div>
      )}

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl fr-glass gap-1 overflow-x-auto max-w-full">
          {[
            { id: 'home', label: t.tabHome },
            { id: 'fuel', label: t.tabFuel },
            { id: 'roadside', label: t.tabRoadside },
            { id: 'track', label: t.tabTrack },
            { id: 'profile', label: t.tabProfile },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as CustomerTab)}
                className={`relative shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="customer-subtab"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-electric-500/25 border border-cyan-400/40"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border ${
              online
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-400/20'
                : 'bg-amber-500/10 text-amber-300 border-amber-400/25'
            }`}
          >
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {online ? `${t.onlineLabel} · Hyderabad` : t.offlineLabel}
          </span>
          <DemoBadge />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {tab === 'home' && (
          <FadeSlide key="home" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <GlassCard className="lg:col-span-7 p-6 relative overflow-hidden">
              <div
                className="absolute -top-24 -right-24 w-72 h-72 rounded-full pointer-events-none opacity-60"
                style={{
                  background: 'radial-gradient(circle, rgba(34,211,238,0.28), transparent 70%)',
                }}
              />
              <div className="relative z-10">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-cyan-300 bg-cyan-400/10 border border-cyan-400/25 px-2.5 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.heroBadge}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-4 leading-tight">
                  {t.heroTitle1}
                  <span className="block text-cyan-300">{t.heroTitle2}</span>
                </h2>
                <p className="text-sm text-slate-300 mt-2.5 max-w-xl">{t.heroSub}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-6">
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setTab('fuel')}
                    className="p-4 rounded-2xl fr-glass-active text-left"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-cyan-400/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
                        <Fuel className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-mono text-cyan-300">~14–20 min</span>
                    </div>
                    <p className="font-semibold text-white mt-3">{t.ctaFuel}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{t.ctaFuelSub}</p>
                  </motion.button>

                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setTab('roadside')}
                    className="p-4 rounded-2xl fr-glass text-left hover:border-blue-400/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-300">
                        <Wrench className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-mono text-blue-300">~18–26 min</span>
                    </div>
                    <p className="font-semibold text-white mt-3">{t.ctaRoadside}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{t.ctaRoadsideSub}</p>
                  </motion.button>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">{t.activeVehicle}</h3>
                  <button
                    onClick={() => setVehicleModalOpen(true)}
                    className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Vehicle
                  </button>
                </div>
                <div className="mt-3 space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {vehicles.map((v) => (
                    <RadioOptionCard
                      key={v.id}
                      selected={selectedVehicle === v.id}
                      onSelect={() => setSelectedVehicle(v.id)}
                      icon={<Car className="w-5 h-5" />}
                      title={v.label}
                      subtitle={v.kind}
                    />
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">
                      17.3850° N, 78.4867° E
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      Banjara Hills, Hyderabad (Demo Pin)
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setTab('track')}
                  className="text-xs font-medium text-cyan-300 hover:text-cyan-200 shrink-0 ml-2"
                >
                  {t.tabTrack}
                </button>
              </div>
            </GlassCard>
          </FadeSlide>
        )}

        {tab === 'fuel' && (
          <FadeSlide key="fuel" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <GlassCard className="lg:col-span-7 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">{t.fuelTitle}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Vehicle: <strong className="text-cyan-300">{activeVehicleObj?.label}</strong> · Real
                    fuel dispatch is disabled.
                  </p>
                </div>
                <DemoBadge label="SIMULATED" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <RadioOptionCard
                  selected={fuelType === 'petrol'}
                  onSelect={() => setFuelType('petrol')}
                  icon={<Fuel className="w-5 h-5" />}
                  title="Petrol"
                  subtitle="₹105.00 / L (est.)"
                />
                <RadioOptionCard
                  selected={fuelType === 'diesel'}
                  onSelect={() => setFuelType('diesel')}
                  icon={<Fuel className="w-5 h-5" />}
                  title="Diesel"
                  subtitle="₹94.00 / L (est.)"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-300">
                    Quantity (AI Recommends 5 L to reach nearest station)
                  </span>
                  <span className="text-sm font-mono font-semibold text-cyan-300">{litres} L</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[2, 5, 10, 15].map((q) => (
                    <button
                      key={q}
                      onClick={() => setLitres(q)}
                      className={`py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                        litres === q
                          ? 'fr-glass-active text-white'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {q} L
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-cyan-300" />
                    <div>
                      <p className="text-xs font-medium text-white">{t.scheduleLabel}</p>
                      <p className="text-[11px] text-slate-400">
                        FR-07 enforces future timestamps only
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setScheduled(!scheduled);
                      setScheduleErr('');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      scheduled
                        ? 'bg-cyan-400/20 border-cyan-400/40 text-cyan-200'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {scheduled ? 'Scheduled' : 'Emergency Now'}
                  </button>
                </div>

                {scheduled && (
                  <div>
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => {
                        setScheduledAt(e.target.value);
                        setScheduleErr('');
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white focus:outline-none focus:border-cyan-400"
                    />
                    {scheduleErr && <p className="text-[11px] text-rose-400 mt-1">{scheduleErr}</p>}
                  </div>
                )}
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Matched Provider (within 10 km)
                </p>
                <div className="mt-3">
                  <RadioOptionCard
                    selected
                    onSelect={() => {}}
                    icon={<Fuel className="w-5 h-5" />}
                    title={DEMO_PROVIDERS[0].name}
                    subtitle={`${DEMO_PROVIDERS[0].distanceKm} km · ETA ${DEMO_PROVIDERS[0].etaMin}`}
                    badge="DEMO"
                  />
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-white/10 space-y-4">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Simulated Total
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">No real charge processed</p>
                  </div>
                  <SplitMetric prefix="₹" major={estimatedAmount} minor=".00" size="lg" />
                </div>

                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() =>
                    submitDemoRequest(
                      `${fuelType.toUpperCase()} · ${litres} L`,
                      DEMO_PROVIDERS[0].name,
                      DEMO_PROVIDERS[0].etaMin
                    )
                  }
                  className="w-full py-3.5 rounded-xl fr-cta-gradient text-sm font-semibold text-white"
                >
                  {t.submitFuel}
                </motion.button>
              </div>
            </GlassCard>
          </FadeSlide>
        )}

        {tab === 'roadside' && (
          <FadeSlide key="roadside" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <GlassCard className="lg:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">{t.roadsideTitle}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Vehicle: <strong className="text-cyan-300">{activeVehicleObj?.label}</strong> · No
                    fuel quantity required
                  </p>
                </div>
                <DemoBadge label="SIMULATED" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <RadioOptionCard
                  selected={roadsideType === 'tyre'}
                  onSelect={() => setRoadsideType('tyre')}
                  icon={<Disc className="w-5 h-5" />}
                  title="Tyre Assistance"
                  subtitle="Puncture repair & spare fitment"
                />
                <RadioOptionCard
                  selected={roadsideType === 'battery'}
                  onSelect={() => setRoadsideType('battery')}
                  icon={<BatteryCharging className="w-5 h-5" />}
                  title="Battery Jumpstart"
                  subtitle="12V / 24V portable boost"
                />
                <RadioOptionCard
                  selected={roadsideType === 'breakdown'}
                  onSelect={() => setRoadsideType('breakdown')}
                  icon={<Wrench className="w-5 h-5" />}
                  title="Vehicle Breakdown"
                  subtitle="On-spot mechanical inspection"
                />
                <RadioOptionCard
                  selected={roadsideType === 'towing'}
                  onSelect={() => setRoadsideType('towing')}
                  icon={<Truck className="w-5 h-5" />}
                  title="Towing Support"
                  subtitle="Flatbed or wheel-lift recovery"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1.5">
                  Describe the issue (optional)
                </label>
                <textarea
                  rows={2}
                  value={roadsideNotes}
                  onChange={(e) => setRoadsideNotes(e.target.value.slice(0, 300))}
                  placeholder="e.g., Front left tyre flat near Jubilee Hills checkpost..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Nearby Roadside Partner
                </p>
                <div className="mt-3">
                  <RadioOptionCard
                    selected
                    onSelect={() => {}}
                    icon={<Wrench className="w-5 h-5" />}
                    title={DEMO_PROVIDERS[1].name}
                    subtitle={`${DEMO_PROVIDERS[1].distanceKm} km · ETA ${DEMO_PROVIDERS[1].etaMin}`}
                    badge="DEMO"
                  />
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-white/10 space-y-4">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Estimated Visit Fee
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">Simulated prototype quote</p>
                  </div>
                  <SplitMetric prefix="₹" major="399" minor=".00" size="lg" />
                </div>

                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() =>
                    submitDemoRequest(
                      `ROADSIDE · ${roadsideType.toUpperCase()}`,
                      DEMO_PROVIDERS[1].name,
                      DEMO_PROVIDERS[1].etaMin
                    )
                  }
                  className="w-full py-3.5 rounded-xl fr-cta-gradient text-sm font-semibold text-white"
                >
                  {t.submitRoadside}
                </motion.button>
              </div>
            </GlassCard>
          </FadeSlide>
        )}

        {tab === 'track' && (
          <FadeSlide key="track" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <GlassCard className="lg:col-span-7 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-white">{t.liveTrackTitle}</h3>
                  <p className="text-xs text-slate-400">
                    {submittedRequest
                      ? `${submittedRequest.id} · ${submittedRequest.provider} · ${submittedRequest.vehicle}`
                      : 'DEMO Fuel Point (not real) · Prototype Route'}
                  </p>
                </div>
                <DemoBadge label="SIMULATED GPS" />
              </div>

              <div className="relative h-64 rounded-2xl bg-[#050A19] border border-white/10 overflow-hidden">
                <svg className="w-full h-full" viewBox="0 0 600 260" fill="none">
                  <g stroke="rgba(148,163,184,0.08)" strokeWidth="1">
                    {[60, 120, 180, 240, 300, 360, 420, 480, 540].map((x) => (
                      <line key={x} x1={x} y1="0" x2={x} y2="260" />
                    ))}
                    {[50, 100, 150, 200].map((y) => (
                      <line key={y} x1="0" y1={y} x2="600" y2={y} />
                    ))}
                  </g>
                  <path
                    d="M 90 195 C 190 195, 220 95, 320 110 C 410 125, 450 65, 515 70"
                    stroke="rgba(37,99,235,0.35)"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <motion.path
                    d="M 90 195 C 190 195, 220 95, 320 110 C 410 125, 450 65, 515 70"
                    stroke="#22D3EE"
                    strokeWidth="3"
                    strokeDasharray="8 8"
                    strokeLinecap="round"
                    animate={{ strokeDashoffset: [0, -32] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
                  />
                  <circle cx="515" cy="70" r="18" fill="rgba(34,211,238,0.16)" />
                  <circle cx="515" cy="70" r="7" fill="#22D3EE" />
                </svg>

                {!cancelled && (
                  <motion.div
                    animate={{
                      left: `${14 + progressPct * 0.68}%`,
                      top: `${72 - progressPct * 0.48}%`,
                    }}
                    transition={{ duration: 0.9, ease: FR_EASE }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-electric-500 text-white text-[11px] font-semibold shadow-glow-blue border border-cyan-300/60"
                  >
                    <Navigation className="w-3 h-3" />
                    Partner
                  </motion.div>
                )}

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#070D1F]/90 border border-white/10 backdrop-blur-md">
                  <div>
                    <p className="text-[11px] text-slate-400">
                      {cancelled ? 'Request Cancelled' : 'Estimated Arrival (with uncertainty)'}
                    </p>
                    <p className="text-sm font-bold text-white">
                      {cancelled ? 'No active dispatch' : '11–16 min · ~1.1 km away'}
                    </p>
                  </div>
                  <button
                    onClick={() => setChatOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-500/20 hover:bg-electric-500/35 border border-cyan-400/40 text-xs font-semibold text-cyan-200"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {t.inAppChat}
                  </button>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white mb-4">Request Progression</h3>
                <div className="space-y-3">
                  {STATUS_STEPS.map((st, idx) => {
                    const done = !cancelled && idx <= statusIdx;
                    return (
                      <div key={st} className="flex items-center gap-3">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                            done
                              ? 'bg-cyan-400/20 border-cyan-400 text-cyan-300'
                              : 'bg-white/5 border-white/10 text-slate-500'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <p
                          className={`text-sm font-medium capitalize ${
                            done ? 'text-white' : 'text-slate-500'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </p>
                      </div>
                    );
                  })}
                </div>
                {submittedReview && (
                  <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-xs text-emerald-200">
                    {submittedReview}
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {!cancelled && statusIdx < STATUS_STEPS.length - 1 && (
                  <button
                    onClick={() => setStatusIdx((prev) => Math.min(STATUS_STEPS.length - 1, prev + 1))}
                    className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white"
                  >
                    Simulate Next Step
                  </button>
                )}
                {!cancelled && statusIdx <= 1 && (
                  <button
                    onClick={() => setCancelled(true)}
                    className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-medium text-rose-200 inline-flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {t.cancelRequest}
                  </button>
                )}
                {!cancelled && statusIdx === STATUS_STEPS.length - 1 && (
                  <button
                    onClick={() => setReviewOpen(true)}
                    className="flex-1 py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Star className="w-3.5 h-3.5" />
                    {t.rateService}
                  </button>
                )}
              </div>
            </GlassCard>
          </FadeSlide>
        )}

        {tab === 'profile' && (
          <FadeSlide key="profile" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <GlassCard className="lg:col-span-6 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <UserCircle2 className="w-5 h-5 text-cyan-300" />
                <h2 className="text-lg font-bold text-white">{t.tabProfile}</h2>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Full Name (max 120)</label>
                  <input
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value.slice(0, 120))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Phone</label>
                  <input
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value.slice(0, 20))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Preferred Language</label>
                  <select
                    value={lang}
                    onChange={(e) => onLangChange(e.target.value as LangCode)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                onClick={saveProfile}
                className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
              >
                {profileSaved ? 'Saved Locally!' : 'Save Profile Settings'}
              </button>
            </GlassCard>

            <GlassCard className="lg:col-span-6 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">{t.manageVehicles}</h3>
                <button
                  onClick={() => setVehicleModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-cyan-400/15 border border-cyan-400/35 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              <div className="space-y-2.5">
                {vehicles.map((v) => (
                  <div
                    key={v.id}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{v.label}</p>
                      <p className="text-xs text-slate-400">{v.kind}</p>
                    </div>
                    {vehicles.length > 1 && (
                      <button
                        aria-label={`Remove ${v.label}`}
                        onClick={() => {
                          setVehicles((prev) => prev.filter((item) => item.id !== v.id));
                          if (selectedVehicle === v.id) {
                            const fallback = vehicles.find((item) => item.id !== v.id);
                            if (fallback) setSelectedVehicle(fallback.id);
                          }
                        }}
                        className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </GlassCard>
          </FadeSlide>
        )}
      </AnimatePresence>

      {/* Modals & Drawers */}
      <ActionModal
        open={vehicleModalOpen}
        title="Add Vehicle"
        onClose={() => {
          setVehicleModalOpen(false);
          setVehicleErr('');
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Registration Number</label>
            <input
              value={newReg}
              onChange={(e) => setNewReg(e.target.value)}
              placeholder="e.g. TS 09 AB 1234"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Vehicle Type</label>
            <select
              value={newKind}
              onChange={(e) => setNewKind(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="Car · Petrol">Car · Petrol</option>
              <option value="Car · Diesel">Car · Diesel</option>
              <option value="Two-Wheeler · Petrol">Two-Wheeler · Petrol</option>
              <option value="Commercial · Diesel">Commercial · Diesel</option>
            </select>
          </div>
          {vehicleErr && <p className="text-xs text-rose-400">{vehicleErr}</p>}
          <button
            onClick={handleAddVehicle}
            className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
          >
            Save Vehicle
          </button>
        </div>
      </ActionModal>

      <ChatDrawer
        open={chatOpen}
        partnerName={submittedRequest?.provider || 'DEMO Partner'}
        onClose={() => setChatOpen(false)}
      />

      <ReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onSubmit={(rating, comment) =>
          setSubmittedReview(`Review recorded (Simulated): ${rating}/5 stars${comment ? ` — "${comment}"` : ''}`)
        }
      />
    </div>
  );
}
