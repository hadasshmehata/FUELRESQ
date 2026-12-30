import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Fuel,
  Wrench,
  Clock,
  CheckCircle2,
  Navigation,
  Car,
  BatteryCharging,
  Disc,
  Truck,
  MessageSquare,
  Plus,
  Trash2,
  UserCircle2,
  Star,
  XCircle,
  CreditCard,
  Smartphone,
  Banknote,
} from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { DemoBadge, GlassCard, RadioOptionCard } from '../components/ui/GlassCard';
import { FadeSlide, SplitMetric } from '../components/ui/MotionPrimitives';
import { DEMO_PROVIDERS, SUPPORTED_LANGUAGES } from '../data/demoData';
import { LangCode } from '../i18n/translations';
import { useApp } from '../context/AppContext';
import { ActionModal } from '../components/modals/ActionModal';
import { ChatDrawer } from '../components/modals/ChatDrawer';
import { ReviewModal } from '../components/modals/ReviewModal';
import { PaymentModal } from '../components/modals/PaymentModal';
import { LeafletMap } from '../components/map/LeafletMap';
import {
  submitServiceRequest,
  cancelServiceRequest,
  updateProfileRpc,
  fetchNearbyProviders,
  requestAccountDeletionRpc,
  fetchRequestStateRpc,
  submitRequestReviewRpc,
  fetchCustomerMyRequestsRpc,
  getRequestPaymentRpc,
  fetchProfileRpc,
  customerPaymentHistoryRpc,
  addVehicleRpc,
  updateVehicleRpc,
  deleteVehicleRpc,
  setDefaultVehicleRpc,
  DiscoveredProvider,
} from '../lib/db';
import { calculateSimulatedQuote, isQuoteExpired } from '../lib/pricing';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { saveOfflineDraft, getOfflineDrafts, clearOfflineDraft } from '../lib/offlineQueue';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export function FuelAssistPage() {
  const navigate = useNavigate();
  const online = useNetworkStatus();
  const { t, vehicles, selectedVehicle, setSelectedVehicle, setSubmittedRequest, addServiceHistory } = useApp();
  const [fuelType, setFuelType] = useState<'petrol' | 'diesel'>('petrol');
  const [litres, setLitres] = useState<number>(5);
  const [scheduled, setScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [scheduleErr, setScheduleErr] = useState('');
  const [offlineSavedMsg, setOfflineSavedMsg] = useState('');
  const [coords, setCoords] = useState({ lat: 17.38, lng: 78.48 });
  const [locationMode, setLocationMode] = useState<'prototype_default' | 'gps_confirmed' | 'manual_pin'>('prototype_default');
  const [nearby, setNearby] = useState<DiscoveredProvider[]>([]);
  const [providerErr, setProviderErr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cash'>('upi');
  const [submitting, setSubmitting] = useState(false);
  const [quote, setQuote] = useState(() => calculateSimulatedQuote('petrol', 5));

  useEffect(() => {
    setQuote(calculateSimulatedQuote(fuelType, litres));
  }, [fuelType, litres]);

  useEffect(() => {
    let active = true;
    setProviderErr('');
    void fetchNearbyProviders(coords.lat, coords.lng, fuelType)
      .then((list) => {
        if (active) setNearby(list);
      })
      .catch((err) => {
        if (active) {
          setNearby([]);
          setProviderErr(err instanceof Error ? err.message : 'Provider lookup failed.');
        }
      });
    return () => {
      active = false;
    };
  }, [coords.lat, coords.lng, fuelType]);

  const matchedProvider = nearby[0] || null;
  const activeVehicleObj = vehicles.find((v) => v.id === selectedVehicle) || vehicles[0];

  const submitFuel = async () => {
    setOfflineSavedMsg('');
    if (scheduled && (!scheduledAt || new Date(scheduledAt).getTime() <= Date.now())) {
      setScheduleErr('Scheduled time must be in the future (FR-07).');
      return;
    }
    setScheduleErr('');

    const activeQuote = isQuoteExpired(quote) ? calculateSimulatedQuote(fuelType, litres) : quote;
    if (activeQuote !== quote) setQuote(activeQuote);

    if (!online) {
      saveOfflineDraft({
        service: fuelType,
        litres,
        lat: coords.lat,
        lng: coords.lng,
        scheduledFor: scheduled ? scheduledAt : undefined,
      });
      setOfflineSavedMsg('Saved Offline — Not Dispatched. Will remain local until connectivity returns.');
      return;
    }

    if (!matchedProvider) {
      setScheduleErr(providerErr || 'No verified DEMO provider within 10 km radius.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitServiceRequest({
        service: fuelType,
        litres,
        lat: coords.lat,
        lng: coords.lng,
        providerId: matchedProvider.id,
        vehicleId: activeVehicleObj?.id,
        paymentMethod,
        quoteAmountPaise: activeQuote.totalPaise,
        quoteExpiresAt: activeQuote.expiresAt,
        idempotencyKey: crypto.randomUUID(),
        scheduledFor: scheduled ? scheduledAt : undefined,
      });
      const reqObj = {
        id: res.id,
        service: `${fuelType.toUpperCase()} · ${litres} L`,
        provider: matchedProvider.name,
        vehicle: activeVehicleObj?.label || 'Unassigned',
        vehicleId: activeVehicleObj?.id,
        eta: DEMO_PROVIDERS[0].etaMin,
        paymentMethod,
        quoteAmountInr: activeQuote.totalInr,
        quoteAmountPaise: activeQuote.totalPaise,
        quoteExpiresAt: activeQuote.expiresAt,
        mode: res.mode,
        status: 'submitted',
        lat: coords.lat,
        lng: coords.lng,
      };
      setSubmittedRequest(reqObj);
      addServiceHistory(reqObj);
      navigate('/track');
    } catch (err) {
      setScheduleErr(err instanceof Error ? err.message : 'Unable to submit fuel request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: t.fuelTitle }]}>
      <FadeSlide className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-7 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-white">{t.fuelTitle}</h1>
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

          <div>
            <label className="text-xs text-slate-400 block mb-1.5">Select Vehicle</label>
            <select
              aria-label="Select vehicle"
              value={selectedVehicle}
              onChange={(e) => setSelectedVehicle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} ({v.kind})
                </option>
              ))}
            </select>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-cyan-300" />
                <div>
                  <p className="text-xs font-medium text-white">{t.scheduleLabel}</p>
                  <p className="text-[11px] text-slate-400">FR-07 enforces future timestamps only</p>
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
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white"
                />
                {scheduleErr && <p className="text-[11px] text-rose-400 mt-1">{scheduleErr}</p>}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">Pin Location (Click map or use GPS)</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!navigator.geolocation) {
                      setScheduleErr('Geolocation unavailable; click the map to set your pin.');
                      return;
                    }
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setCoords({
                          lat: Number(pos.coords.latitude.toFixed(5)),
                          lng: Number(pos.coords.longitude.toFixed(5)),
                        });
                        setLocationMode('gps_confirmed');
                        setScheduleErr('');
                      },
                      () => setScheduleErr('Location permission denied or timed out. Adjust pin manually.'),
                      { enableHighAccuracy: true, timeout: 8000 }
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-400/15 border border-cyan-400/35 text-cyan-200 font-medium"
                >
                  Use Current GPS
                </button>
                <span className="font-mono text-cyan-300">
                  {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              {locationMode === 'gps_confirmed'
                ? 'GPS location confirmed.'
                : locationMode === 'manual_pin'
                ? 'Manual map pin selected.'
                : 'Approximate prototype pin — click "Use Current GPS" or tap the map to confirm.'}
            </p>
            <LeafletMap
              lat={coords.lat}
              lng={coords.lng}
              providerLat={matchedProvider?.lat}
              providerLng={matchedProvider?.lng}
              onSelectLocation={(lat, lng) => {
                setCoords({ lat, lng });
                setLocationMode('manual_pin');
              }}
              heightClass="h-44"
            />
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Matched Provider (within 10 km)
            </p>
            <div className="mt-3">
              {providerErr ? (
                <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
                  {providerErr}
                </div>
              ) : matchedProvider ? (
                <RadioOptionCard
                  selected
                  onSelect={() => {}}
                  icon={<Fuel className="w-5 h-5" />}
                  title={matchedProvider.name}
                  subtitle={`${(matchedProvider.distanceM / 1000).toFixed(1)} km · ETA ${DEMO_PROVIDERS[0].etaMin}`}
                  badge="DEMO"
                />
              ) : (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 space-y-2">
                  <p>No verified DEMO fuel provider within 10 km of your selected pin.</p>
                  <button
                    onClick={() => navigate('/roadside')}
                    className="text-cyan-300 underline font-semibold"
                  >
                    Try Roadside Assistance or Dial 112
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                Pay With (Simulated)
              </p>
              <div className="space-y-2">
                <RadioOptionCard
                  selected={paymentMethod === 'upi'}
                  onSelect={() => setPaymentMethod('upi')}
                  icon={<Smartphone className="w-4 h-4" />}
                  title="UPI (Simulated)"
                  subtitle="demo@upi · Instant prototype"
                />
                <RadioOptionCard
                  selected={paymentMethod === 'card'}
                  onSelect={() => setPaymentMethod('card')}
                  icon={<CreditCard className="w-4 h-4" />}
                  title="Card **** 4821 (Simulated)"
                  subtitle="No real charge processed"
                />
                <RadioOptionCard
                  selected={paymentMethod === 'cash'}
                  onSelect={() => setPaymentMethod('cash')}
                  icon={<Banknote className="w-4 h-4" />}
                  title="Pay on Arrival (Simulated)"
                  subtitle="Confirm upon completion"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Fuel Base ({litres} L)</span>
                <span className="font-mono text-slate-200">₹{quote.baseInr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Delivery Fee (Est.)</span>
                <span className="font-mono text-slate-200">₹{quote.serviceFeeInr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>GST (5% on fee)</span>
                <span className="font-mono text-slate-200">₹{quote.taxInr.toFixed(2)}</span>
              </div>
              <div className="flex items-end justify-between pt-1.5 border-t border-white/10">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Simulated Total
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">No real charge processed</p>
                </div>
                <SplitMetric
                  prefix="₹"
                  major={Math.floor(quote.totalInr)}
                  minor={`.${Math.round((quote.totalInr % 1) * 100)
                    .toString()
                    .padStart(2, '0')}`}
                  size="lg"
                />
              </div>
            </div>

            {offlineSavedMsg && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200">
                {offlineSavedMsg}
              </div>
            )}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              disabled={submitting}
              onClick={() => void submitFuel()}
              className="w-full py-3.5 rounded-xl fr-cta-gradient text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : t.submitFuel}
            </motion.button>
          </div>
        </GlassCard>
      </FadeSlide>
    </PageShell>
  );
}

export function RoadsidePage() {
  const navigate = useNavigate();
  const online = useNetworkStatus();
  const { t, vehicles, selectedVehicle, setSubmittedRequest, addServiceHistory } = useApp();
  const [roadsideType, setRoadsideType] = useState<'breakdown' | 'tyre' | 'battery' | 'towing'>('tyre');
  const [roadsideNotes, setRoadsideNotes] = useState('');
  const [coords, setCoords] = useState({ lat: 17.38, lng: 78.48 });
  const [offlineMsg, setOfflineMsg] = useState('');
  const [roadsideErr, setRoadsideErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [nearby, setNearby] = useState<DiscoveredProvider[]>([]);
  const [providerErr, setProviderErr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cash'>('upi');
  const [quote, setQuote] = useState(() => calculateSimulatedQuote('tyre', null));

  useEffect(() => {
    setQuote(calculateSimulatedQuote(roadsideType, null));
  }, [roadsideType]);

  useEffect(() => {
    let active = true;
    setProviderErr('');
    void fetchNearbyProviders(coords.lat, coords.lng, roadsideType)
      .then((list) => {
        if (active) setNearby(list);
      })
      .catch((err) => {
        if (active) {
          setNearby([]);
          setProviderErr(err instanceof Error ? err.message : 'Roadside provider lookup failed.');
        }
      });
    return () => {
      active = false;
    };
  }, [coords.lat, coords.lng, roadsideType]);

  const matchedProvider = nearby[0] || null;
  const activeVehicleObj = vehicles.find((v) => v.id === selectedVehicle) || vehicles[0];

  const submitRoadside = async () => {
    setOfflineMsg('');
    setRoadsideErr('');
    const activeQuote = isQuoteExpired(quote) ? calculateSimulatedQuote(roadsideType, null) : quote;
    if (activeQuote !== quote) setQuote(activeQuote);

    if (!online) {
      saveOfflineDraft({
        service: roadsideType,
        litres: null,
        lat: coords.lat,
        lng: coords.lng,
        notes: roadsideNotes || undefined,
      });
      setOfflineMsg('Saved Offline — Not Dispatched. Will remain local until connectivity returns.');
      return;
    }

    if (!matchedProvider) {
      setRoadsideErr(providerErr || 'No verified DEMO roadside partner within 10 km radius.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitServiceRequest({
        service: roadsideType,
        litres: null,
        lat: coords.lat,
        lng: coords.lng,
        providerId: matchedProvider.id,
        vehicleId: activeVehicleObj?.id,
        paymentMethod,
        quoteAmountPaise: activeQuote.totalPaise,
        quoteExpiresAt: activeQuote.expiresAt,
        idempotencyKey: crypto.randomUUID(),
        notes: roadsideNotes || undefined,
      });
      const reqObj = {
        id: res.id,
        service: `ROADSIDE · ${roadsideType.toUpperCase()}`,
        provider: matchedProvider.name,
        vehicle: activeVehicleObj?.label || 'Unassigned',
        vehicleId: activeVehicleObj?.id,
        eta: DEMO_PROVIDERS[1].etaMin,
        paymentMethod,
        quoteAmountInr: activeQuote.totalInr,
        quoteAmountPaise: activeQuote.totalPaise,
        quoteExpiresAt: activeQuote.expiresAt,
        mode: res.mode,
        status: 'submitted',
        lat: coords.lat,
        lng: coords.lng,
      };
      setSubmittedRequest(reqObj);
      addServiceHistory(reqObj);
      navigate('/track');
    } catch (err) {
      setRoadsideErr(err instanceof Error ? err.message : 'Unable to submit roadside request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: t.roadsideTitle }]}>
      <FadeSlide className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-white">{t.roadsideTitle}</h1>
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
            <label className="text-xs text-slate-300 block mb-1.5">Describe the issue (optional)</label>
            <textarea
              rows={2}
              value={roadsideNotes}
              onChange={(e) => setRoadsideNotes(e.target.value.slice(0, 300))}
              placeholder="e.g., Front left tyre flat near Jubilee Hills checkpost..."
              className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">Pin Location (Click map or use GPS)</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!navigator.geolocation) {
                      setRoadsideErr('Geolocation unavailable; click the map to set your pin.');
                      return;
                    }
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setCoords({
                          lat: Number(pos.coords.latitude.toFixed(5)),
                          lng: Number(pos.coords.longitude.toFixed(5)),
                        });
                        setRoadsideErr('');
                      },
                      () => setRoadsideErr('Location permission denied or timed out. Adjust pin manually.'),
                      { enableHighAccuracy: true, timeout: 8000 }
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-400/15 border border-cyan-400/35 text-cyan-200 font-medium"
                >
                  Use Current GPS
                </button>
                <span className="font-mono text-cyan-300">
                  {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </span>
              </div>
            </div>
            <LeafletMap
              lat={coords.lat}
              lng={coords.lng}
              providerLat={17.39}
              providerLng={78.49}
              onSelectLocation={(lat, lng) => setCoords({ lat, lng })}
              heightClass="h-40"
            />
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Nearby Roadside Partner
            </p>
            <div className="mt-3">
              {matchedProvider ? (
                <RadioOptionCard
                  selected
                  onSelect={() => {}}
                  icon={<Wrench className="w-5 h-5" />}
                  title={matchedProvider.name}
                  subtitle={`${(matchedProvider.distanceM / 1000).toFixed(1)} km · ETA ${DEMO_PROVIDERS[1].etaMin}`}
                  badge="DEMO"
                />
              ) : (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
                  No verified DEMO roadside partner within 10 km. For emergencies, dial <strong>112</strong>.
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                Pay With (Simulated)
              </p>
              <div className="space-y-2">
                <RadioOptionCard
                  selected={paymentMethod === 'upi'}
                  onSelect={() => setPaymentMethod('upi')}
                  icon={<Smartphone className="w-4 h-4" />}
                  title="UPI (Simulated)"
                  subtitle="demo@upi · Instant prototype"
                />
                <RadioOptionCard
                  selected={paymentMethod === 'card'}
                  onSelect={() => setPaymentMethod('card')}
                  icon={<CreditCard className="w-4 h-4" />}
                  title="Card **** 4821 (Simulated)"
                  subtitle="No real charge processed"
                />
                <RadioOptionCard
                  selected={paymentMethod === 'cash'}
                  onSelect={() => setPaymentMethod('cash')}
                  icon={<Banknote className="w-4 h-4" />}
                  title="Pay on Arrival (Simulated)"
                  subtitle="Confirm upon completion"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Service Base ({roadsideType})</span>
                <span className="font-mono text-slate-200">₹{quote.baseInr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Visit Fee + GST (5%)</span>
                <span className="font-mono text-slate-200">₹{(quote.serviceFeeInr + quote.taxInr).toFixed(2)}</span>
              </div>
              <div className="flex items-end justify-between pt-1.5 border-t border-white/10">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Estimated Total
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Simulated prototype quote</p>
                </div>
                <SplitMetric
                  prefix="₹"
                  major={Math.floor(quote.totalInr)}
                  minor={`.${Math.round((quote.totalInr % 1) * 100)
                    .toString()
                    .padStart(2, '0')}`}
                  size="lg"
                />
              </div>
            </div>

            {roadsideErr && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                {roadsideErr}
              </div>
            )}
            {offlineMsg && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200">
                {offlineMsg}
              </div>
            )}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              disabled={submitting}
              onClick={() => void submitRoadside()}
              className="w-full py-3.5 rounded-xl fr-cta-gradient text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : t.submitRoadside}
            </motion.button>
          </div>
        </GlassCard>
      </FadeSlide>
    </PageShell>
  );
}

const STATUS_STEPS = ['submitted', 'accepted', 'en_route', 'arrived', 'completed'] as const;

export function TrackPage() {
  const { t, submittedRequest, setSubmittedRequest } = useApp();
  const isDemoReq = !submittedRequest || submittedRequest.id.startsWith('FRQ-DEMO-') || submittedRequest.mode !== 'supabase';
  const [statusIdx, setStatusIdx] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const [cancelErr, setCancelErr] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [paidTx, setPaidTx] = useState<string | null>(null);
  const [paidStatus, setPaidStatus] = useState<string | null>(null);
  const [submittedReview, setSubmittedReview] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<Array<{ id: string; label: string; status: string }>>([]);
  const [trackLoadErr, setTrackLoadErr] = useState('');
  const [liveQuoteInr, setLiveQuoteInr] = useState<number>(
    submittedRequest?.quoteAmountInr ?? calculateSimulatedQuote('petrol', 5).totalInr
  );

  // Restore authenticated customer's active & historical requests from Supabase on reload
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    const pinnedId = sessionStorage.getItem('fr_selected_request_id');
    void fetchCustomerMyRequestsRpc()
      .then((rows) => {
        if (!active || rows.length === 0) return;
        setMyRequests(
          rows.map((r) => ({
            id: r.id,
            label: `${r.service.toUpperCase()}${r.litres ? ` · ${r.litres} L` : ''} (${r.status})`,
            status: r.status,
          }))
        );
        const requestedId = pinnedId || (submittedRequest && !submittedRequest.id.startsWith('FRQ-DEMO-') ? submittedRequest.id : null);
        const target = requestedId ? rows.find((r) => r.id === requestedId) : rows[0];
        if (requestedId && !target) {
          setTrackLoadErr(`Selected request ${requestedId} was not found or is unavailable.`);
          return;
        }
        if (!target) return;
        sessionStorage.setItem('fr_selected_request_id', target.id);
        if (!submittedRequest || submittedRequest.id.startsWith('FRQ-DEMO-') || submittedRequest.id !== target.id) {
          setSubmittedRequest({
            id: target.id,
            service: `${target.service.toUpperCase()}${target.litres ? ` · ${target.litres} L` : ''}`,
            provider: target.provider_name || 'DEMO Provider',
            vehicle: target.vehicle_registration || 'Unassigned',
            vehicleId: target.vehicle_id || undefined,
            eta: 'Restored from DB',
            paymentMethod: (target.payment_method as 'upi' | 'card' | 'cash') || 'upi',
            quoteAmountInr: target.quote_amount_paise ? target.quote_amount_paise / 100 : undefined,
            quoteAmountPaise: target.quote_amount_paise || undefined,
            mode: 'supabase',
            status: target.status,
            lat: target.lat,
            lng: target.lng,
          });
        }
        if (target.tx_ref && target.payment_status) {
          setPaidTx(target.tx_ref);
          setPaidStatus(target.payment_status);
        }
      })
      .catch((err) => {
        if (active) setTrackLoadErr(err instanceof Error ? err.message : 'Unable to restore requests.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!submittedRequest || isDemoReq) return;
    void getRequestPaymentRpc(submittedRequest.id)
      .then((pay) => {
        if (pay) {
          setPaidTx(pay.tx_ref);
          setPaidStatus(pay.status);
          setLiveQuoteInr(pay.amount_paise / 100);
        }
      })
      .catch(() => {
        // ignore if no payment yet
      });
  }, [submittedRequest?.id, isDemoReq]);

  useEffect(() => {
    if (submittedRequest?.quoteAmountInr) {
      setLiveQuoteInr(submittedRequest.quoteAmountInr);
    }
  }, [submittedRequest?.quoteAmountInr]);

  useEffect(() => {
    if (!submittedRequest || isDemoReq) return;
    let active = true;
    const syncFromRow = (row: { status: string; quote_amount_paise?: number | null }) => {
      if (!active) return;
      if (row.status === 'cancelled') {
        setCancelled(true);
        return;
      }
      const idx = STATUS_STEPS.indexOf(row.status as (typeof STATUS_STEPS)[number]);
      if (idx >= 0) setStatusIdx(idx);
      if (row.quote_amount_paise) setLiveQuoteInr(row.quote_amount_paise / 100);
    };
    void fetchRequestStateRpc(submittedRequest.id)
      .then((row) => {
        if (row) syncFromRow(row);
      })
      .catch(() => {
        // retain last known status if offline
      });
    if (!isSupabaseConfigured || !supabase) return;
    const channel = supabase
      .channel(`req-${submittedRequest.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'requests', filter: `id=eq.${submittedRequest.id}` },
        (payload) => {
          const next = payload.new as { status?: string; quote_amount_paise?: number | null };
          if (next.status) syncFromRow({ status: next.status, quote_amount_paise: next.quote_amount_paise });
        }
      )
      .subscribe();
    return () => {
      active = false;
      void supabase?.removeChannel(channel);
    };
  }, [submittedRequest, isDemoReq]);

  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: t.tabTrack }]}>
      <FadeSlide className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-white">{t.liveTrackTitle}</h1>
              <p className="text-xs text-slate-400">
                {submittedRequest
                  ? `${submittedRequest.id} · ${submittedRequest.provider} · ${submittedRequest.vehicle}${
                      submittedRequest.paymentMethod ? ` · ${submittedRequest.paymentMethod.toUpperCase()} (Simulated)` : ''
                    }`
                  : 'DEMO Fuel Point (not real) · Prototype Route'}
              </p>
            </div>
            <DemoBadge label={isDemoReq ? 'SIMULATED GPS' : 'LIVE REQUEST'} />
          </div>

          {trackLoadErr && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
              {trackLoadErr}
            </div>
          )}

          {myRequests.length > 1 && (
            <select
              aria-label="Select request to track"
              value={submittedRequest?.id || ''}
              onChange={(e) => {
                const chosen = myRequests.find((m) => m.id === e.target.value);
                if (chosen) {
                  setSubmittedRequest({
                    id: chosen.id,
                    service: chosen.label,
                    provider: submittedRequest?.provider || 'DEMO Provider',
                    vehicle: submittedRequest?.vehicle || 'Vehicle',
                    eta: 'Restored',
                    mode: 'supabase',
                    status: chosen.status,
                  });
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white"
            >
              {myRequests.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id.slice(0, 8)} · {m.label}
                </option>
              ))}
            </select>
          )}

          <LeafletMap
            lat={submittedRequest?.lat ?? 17.38}
            lng={submittedRequest?.lng ?? 78.48}
            providerLat={isDemoReq ? 17.385 : undefined}
            providerLng={isDemoReq ? 78.4867 : undefined}
            heightClass="h-56"
          />

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="flex items-center gap-2.5">
              <Navigation className="w-4 h-4 text-cyan-300" />
              <div>
                <p className="text-[11px] text-slate-400">
                  {cancelled ? 'Request Cancelled' : isDemoReq ? 'Estimated Arrival (Simulated)' : 'Live ETA & GPS'}
                </p>
                <p className="text-sm font-bold text-white">
                  {cancelled
                    ? 'No active dispatch'
                    : isDemoReq
                    ? '11–16 min · ~1.1 km away'
                    : statusIdx >= 2
                    ? submittedRequest?.eta || 'En route — live ETA unavailable'
                    : 'Live partner GPS unavailable until en_route'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-electric-500/20 hover:bg-electric-500/35 border border-cyan-400/40 text-xs font-semibold text-cyan-200"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {t.inAppChat}
            </button>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white mb-4">Request Progression</h2>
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
                    <p className={`text-sm font-medium capitalize ${done ? 'text-white' : 'text-slate-500'}`}>
                      {st.replace('_', ' ')}
                    </p>
                  </div>
                );
              })}
            </div>
            {cancelErr && (
              <div className="mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
                {cancelErr}
              </div>
            )}
            {submittedReview && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-xs text-emerald-200">
                {submittedReview}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {!cancelled && !paidTx && (
              <button
                onClick={() => setPayOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/40 text-xs font-semibold text-cyan-200"
              >
                Simulated Checkout
              </button>
            )}
            {paidTx && (
              <span
                className={`px-3 py-2 rounded-xl border text-xs font-mono ${
                  paidStatus === 'pending'
                    ? 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                    : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                }`}
              >
                {paidStatus === 'pending' ? `COD Pending: ${paidTx}` : `Paid (Sim): ${paidTx}`}
              </span>
            )}
            {!cancelled && isDemoReq && statusIdx < STATUS_STEPS.length - 1 && (
              <button
                onClick={() => setStatusIdx((prev) => Math.min(STATUS_STEPS.length - 1, prev + 1))}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white"
              >
                Simulate Next Step
              </button>
            )}
            {!cancelled && statusIdx <= 1 && (
              <button
                disabled={cancelling}
                onClick={async () => {
                  setCancelErr('');
                  setCancelling(true);
                  try {
                    await cancelServiceRequest(submittedRequest?.id || 'FRQ-DEMO-8421');
                    setCancelled(true);
                  } catch (err) {
                    setCancelErr(err instanceof Error ? err.message : 'Unable to cancel request.');
                  } finally {
                    setCancelling(false);
                  }
                }}
                className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-medium text-rose-200 inline-flex items-center gap-1 disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                {cancelling ? 'Cancelling...' : t.cancelRequest}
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

      <ChatDrawer
        open={chatOpen}
        partnerName={submittedRequest?.provider || 'DEMO Partner'}
        requestId={submittedRequest?.id || 'FRQ-DEMO-8421'}
        onClose={() => setChatOpen(false)}
      />
      <ReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onSubmit={async (rating, comment) => {
          if (submittedRequest && !isDemoReq) {
            await submitRequestReviewRpc(submittedRequest.id, rating, comment);
          }
          setSubmittedReview(
            `Review ${isDemoReq ? '(Simulated)' : 'saved'}: ${rating}/5 stars${comment ? ` — "${comment}"` : ''}`
          );
        }}
      />
      <PaymentModal
        open={payOpen}
        requestId={submittedRequest?.id || 'FRQ-DEMO-8421'}
        amountInr={liveQuoteInr}
        method={
          submittedRequest?.paymentMethod === 'card' || submittedRequest?.paymentMethod === 'cash'
            ? submittedRequest.paymentMethod
            : 'upi'
        }
        onClose={() => setPayOpen(false)}
        onSuccess={(ref, status) => {
          setPaidTx(ref);
          setPaidStatus(status);
        }}
      />
    </PageShell>
  );
}

export function ProfilePage() {
  const navigate = useNavigate();
  const online = useNetworkStatus();
  const { t, lang, setLang, vehicles, setVehicles, vehiclesErr, selectedVehicle, setSelectedVehicle, serviceHistory, setSubmittedRequest, addServiceHistory } = useApp();
  const [drafts, setDrafts] = useState(() => getOfflineDrafts());
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncErr, setSyncErr] = useState('');
  const [deletionMsg, setDeletionMsg] = useState('');
  const [profileName, setProfileName] = useState(() =>
    isSupabaseConfigured ? '' : localStorage.getItem('fr_name') || 'Aarav Rao'
  );
  const [profilePhone, setProfilePhone] = useState(() =>
    isSupabaseConfigured ? '' : localStorage.getItem('fr_phone') || '+91 98480 12345'
  );
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileErr, setProfileErr] = useState('');
  const [dbRequests, setDbRequests] = useState<Array<{ id: string; service: string; status: string; provider_name: string | null }>>([]);
  const [dbPayments, setDbPayments] = useState<Array<{ payment_id: string; request_id: string; method: string; status: string; tx_ref: string; amount_paise: number }>>([]);
  const [historyErr, setHistoryErr] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchProfileRpc()
      .then((p) => {
        if (p) {
          setProfileName(p.full_name || '');
          setProfilePhone(p.phone || '');
          if (p.language === 'en' || p.language === 'hi' || p.language === 'te') setLang(p.language);
        }
      })
      .catch((err) => setProfileErr(err instanceof Error ? err.message : 'Failed to load profile.'));
    void fetchCustomerMyRequestsRpc()
      .then((rows) => setDbRequests(rows))
      .catch((err) => setHistoryErr(err instanceof Error ? err.message : 'Failed to load request history.'));
    void customerPaymentHistoryRpc()
      .then((rows) => setDbPayments(rows))
      .catch(() => {});
  }, []);

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [newReg, setNewReg] = useState('');
  const [newKind, setNewKind] = useState('Car · Petrol');
  const [vehicleErr, setVehicleErr] = useState('');

  const handleSaveVehicle = async () => {
    const trimmed = newReg.trim().toUpperCase();
    if (trimmed.length < 2 || trimmed.length > 32) {
      setVehicleErr('Registration must be between 2 and 32 characters (FR-05).');
      return;
    }
    const fuel: 'petrol' | 'diesel' = newKind.toLowerCase().includes('diesel') ? 'diesel' : 'petrol';
    const dbKind: 'two_wheeler' | 'car' | 'commercial' = newKind.toLowerCase().includes('two-wheeler')
      ? 'two_wheeler'
      : newKind.toLowerCase().includes('commercial')
      ? 'commercial'
      : 'car';
    try {
      if (editingVehicleId) {
        await updateVehicleRpc(editingVehicleId, trimmed, dbKind, fuel);
        setVehicles((prev) =>
          prev.map((item) => (item.id === editingVehicleId ? { ...item, label: trimmed, kind: newKind, fuel } : item))
        );
      } else {
        const res = await addVehicleRpc(trimmed, dbKind, fuel);
        const created = {
          id: res.id,
          label: trimmed,
          kind: newKind,
          fuel,
        };
        setVehicles((prev) => [...prev, created]);
        setSelectedVehicle(created.id);
      }
      setEditingVehicleId(null);
      setNewReg('');
      setVehicleErr('');
      setVehicleModalOpen(false);
    } catch (err) {
      setVehicleErr(err instanceof Error ? err.message : 'Unable to save vehicle.');
    }
  };

  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: t.tabProfile }]}>
      <FadeSlide className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassCard className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <UserCircle2 className="w-5 h-5 text-cyan-300" />
            <h1 className="text-lg font-bold text-white">{t.tabProfile}</h1>
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Full Name (max 120)</label>
              <input
                value={profileName}
                onChange={(e) => setProfileName(e.target.value.slice(0, 120))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Phone</label>
              <input
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value.slice(0, 20))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Preferred Language</label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as LangCode)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {profileErr && <p className="text-xs text-rose-400">{profileErr}</p>}
          <button
            onClick={async () => {
              setProfileErr('');
              try {
                if (!isSupabaseConfigured) {
                  localStorage.setItem('fr_name', profileName);
                  localStorage.setItem('fr_phone', profilePhone);
                }
                await updateProfileRpc({ fullName: profileName, phone: profilePhone, language: lang });
                setProfileSaved(true);
                setTimeout(() => setProfileSaved(false), 2000);
              } catch (err) {
                setProfileErr(err instanceof Error ? err.message : 'Unable to save profile.');
              }
            }}
            className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
          >
            {profileSaved ? 'Saved!' : 'Save Profile Settings'}
          </button>

          <div className="pt-3 border-t border-white/10 space-y-2">
            <button
              onClick={async () => {
                await requestAccountDeletionRpc();
                setDeletionMsg('Account deletion request recorded.');
              }}
              className="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-xs font-medium text-rose-200"
            >
              Request Account Deletion
            </button>
            {deletionMsg && <p className="text-xs text-amber-300">{deletionMsg}</p>}
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">{t.manageVehicles}</h2>
            <button
              onClick={() => setVehicleModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-cyan-400/15 border border-cyan-400/35 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Vehicle
            </button>
          </div>
          <div className="space-y-2.5">
            {vehiclesErr && <p className="text-xs text-rose-400">{vehiclesErr}</p>}
            {vehicles.length === 0 && !vehiclesErr && (
              <p className="text-xs text-slate-400">No vehicles saved yet. Add your first vehicle.</p>
            )}
            {vehicles.map((v) => (
              <div
                key={v.id}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5">
                  <Car className="w-4 h-4 text-cyan-300" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {v.label}{' '}
                      {selectedVehicle === v.id && (
                        <span className="ml-1.5 px-2 py-0.5 rounded-full bg-cyan-400/20 text-[10px] font-semibold text-cyan-200">
                          Default
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-400">{v.kind}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {selectedVehicle !== v.id && (
                    <button
                      onClick={async () => {
                        try {
                          await setDefaultVehicleRpc(v.id);
                          setSelectedVehicle(v.id);
                        } catch (err) {
                          setVehicleErr(err instanceof Error ? err.message : 'Unable to set default vehicle.');
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-cyan-400/15 border border-white/10 text-[11px] text-cyan-200"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setEditingVehicleId(v.id);
                      setNewReg(v.label);
                      setNewKind(v.kind);
                      setVehicleErr('');
                      setVehicleModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200"
                  >
                    Edit
                  </button>
                  {vehicles.length > 1 && (
                    <button
                      aria-label={`Remove ${v.label}`}
                      onClick={async () => {
                        try {
                          await deleteVehicleRpc(v.id);
                          setVehicles((prev) => prev.filter((item) => item.id !== v.id));
                          if (selectedVehicle === v.id) {
                            const fallback = vehicles.find((item) => item.id !== v.id);
                            if (fallback) setSelectedVehicle(fallback.id);
                          }
                        } catch (err) {
                          setVehicleErr(err instanceof Error ? err.message : 'Unable to delete vehicle.');
                        }
                      }}
                      className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <h3 className="text-sm font-bold text-white">Service History</h3>
            {historyErr && <p className="text-xs text-rose-400">{historyErr}</p>}
            {(isSupabaseConfigured ? dbRequests : serviceHistory).map((item) => {
              const id = item.id;
              const label = 'service' in item ? item.service : '';
              const statusOrVehicle = 'status' in item ? item.status : item.vehicle;
              return (
                <div key={id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2 text-xs">
                  <span className="text-white font-medium">
                    {label} · {statusOrVehicle}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-cyan-300">{id.slice(0, 12)}</span>
                    <button
                      onClick={() => {
                        sessionStorage.setItem('fr_selected_request_id', id);
                        setSubmittedRequest({
                          id,
                          service: label,
                          provider: 'provider_name' in item ? item.provider_name || 'DEMO Provider' : item.provider,
                          vehicle: 'vehicle' in item ? item.vehicle : 'Vehicle',
                          eta: 'Restored',
                          mode: id.startsWith('FRQ-DEMO-') ? 'simulated' : 'supabase',
                        });
                        navigate('/track');
                      }}
                      className="px-2 py-1 rounded-lg bg-cyan-400/15 border border-cyan-400/30 text-cyan-200 font-semibold"
                    >
                      Track
                    </button>
                  </div>
                </div>
              );
            })}
            {dbPayments.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-300">Payment History</h4>
                {dbPayments.map((p) => (
                  <div key={p.payment_id} className="p-2.5 rounded-xl bg-white/[0.02] border border-white/10 flex justify-between text-[11px]">
                    <span className="text-slate-300 uppercase">{p.method} · {p.status} · ₹{(p.amount_paise / 100).toFixed(2)}</span>
                    <span className="font-mono text-cyan-300">{p.tx_ref}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {drafts.length > 0 && (
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <h3 className="text-sm font-bold text-amber-300">Saved Offline Drafts (Not Dispatched)</h3>
              {syncErr && <p className="text-xs text-rose-400">{syncErr}</p>}
              {drafts.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-between gap-2 text-xs">
                  <span className="text-amber-100">{d.service.toUpperCase()} · {d.status}</span>
                  <div className="flex items-center gap-2">
                    {online && (
                      <button
                        disabled={syncingId === d.id}
                        onClick={async () => {
                          setSyncErr('');
                          setSyncingId(d.id);
                          try {
                            const res = await submitServiceRequest({
                              service: d.service as 'petrol' | 'diesel' | 'breakdown' | 'tyre' | 'battery' | 'towing',
                              litres: d.litres,
                              lat: d.lat,
                              lng: d.lng,
                              providerId: DEMO_PROVIDERS[0].id,
                              notes: d.notes,
                              scheduledFor: d.scheduledFor,
                            });
                            addServiceHistory({
                              id: res.id,
                              service: d.service.toUpperCase(),
                              provider: DEMO_PROVIDERS[0].name,
                              vehicle: vehicles[0]?.label || 'Vehicle',
                              eta: 'Synced',
                            });
                            clearOfflineDraft(d.id);
                            setDrafts(getOfflineDrafts());
                          } catch (err) {
                            setSyncErr(err instanceof Error ? err.message : 'Sync failed.');
                          } finally {
                            setSyncingId(null);
                          }
                        }}
                        className="text-cyan-300 hover:underline font-semibold disabled:opacity-50"
                      >
                        {syncingId === d.id ? 'Syncing...' : 'Sync Now'}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        clearOfflineDraft(d.id);
                        setDrafts(getOfflineDrafts());
                      }}
                      className="text-rose-300 hover:underline"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </FadeSlide>

      <ActionModal
        open={vehicleModalOpen}
        title={editingVehicleId ? 'Edit Vehicle' : 'Add Vehicle'}
        onClose={() => {
          setVehicleModalOpen(false);
          setEditingVehicleId(null);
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Vehicle Type</label>
            <select
              value={newKind}
              onChange={(e) => setNewKind(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0C1530] border border-white/10 text-xs text-white"
            >
              <option value="Car · Petrol">Car · Petrol</option>
              <option value="Car · Diesel">Car · Diesel</option>
              <option value="Two-Wheeler · Petrol">Two-Wheeler · Petrol</option>
              <option value="Commercial · Diesel">Commercial · Diesel</option>
            </select>
          </div>
          {vehicleErr && <p className="text-xs text-rose-400">{vehicleErr}</p>}
          <button
            onClick={handleSaveVehicle}
            className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
          >
            Save Vehicle
          </button>
        </div>
      </ActionModal>
    </PageShell>
  );
}
