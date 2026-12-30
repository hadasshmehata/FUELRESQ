import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Fuel,
  Wrench,
  ShieldAlert,
  Building2,
  Navigation,
  LayoutDashboard,
  ArrowRight,
  Sparkles,
  Radar,
  ShieldCheck,
  Car,
  PhoneCall,
} from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard, DemoBadge } from '../components/ui/GlassCard';
import { FadeSlide, StaggerGroup, StaggerItem } from '../components/ui/MotionPrimitives';
import { useApp } from '../context/AppContext';

export function HomePage() {
  const navigate = useNavigate();
  const { t, vehicles, selectedVehicle } = useApp();
  const activeVehicle = vehicles.find((v) => v.id === selectedVehicle) || vehicles[0];

  const customerEntries = [
    {
      to: '/fuel',
      title: t.ctaFuel,
      sub: t.ctaFuelSub,
      meta: 'EST · 14–20 MIN',
      icon: Fuel,
      highlight: true,
    },
    {
      to: '/roadside',
      title: t.ctaRoadside,
      sub: t.ctaRoadsideSub,
      meta: 'EST · 18–26 MIN',
      icon: Wrench,
      highlight: false,
    },
    {
      to: '/safe',
      title: t.navSafe,
      sub: 'SOS, Trusted Contacts & Consent Sharing',
      meta: 'SAFETY ECOSYSTEM',
      icon: ShieldAlert,
      highlight: false,
    },
  ];

  const portalEntries = [
    {
      to: '/supplier',
      title: t.navSupplier,
      sub: 'Fuel station queue, availability & service radius',
      tag: 'B2B',
      icon: Building2,
    },
    {
      to: '/partner',
      title: t.navPartner,
      sub: 'Assigned jobs, status progression & COD confirm',
      tag: 'FIELD',
      icon: Navigation,
    },
    {
      to: '/admin',
      title: 'Admin Access',
      sub: 'Verification, monitoring, complaints & audit logs',
      tag: 'OPS',
      icon: LayoutDashboard,
    },
  ];

  return (
    <PageShell hideBack>
      <FadeSlide className="space-y-8">
        {/* Flagship Automotive-Tech Cockpit Hero */}
        <GlassCard active className="p-6 sm:p-10 relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-widest text-cyan-300 bg-cyan-400/10 border border-cyan-400/25 px-3 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.heroBadge}
                </span>
                <DemoBadge />
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold text-white leading-[1.08] tracking-tight">
                {t.heroTitle1}
                <span className="block bg-gradient-to-r from-cyan-300 via-sky-300 to-blue-400 bg-clip-text text-transparent">
                  {t.heroTitle2}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                {t.heroSub}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() => navigate('/fuel')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl fr-cta-gradient text-xs sm:text-sm font-semibold text-white"
                >
                  <Fuel className="w-4 h-4" />
                  Launch Fuel Assist
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => navigate('/safe')}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/15 text-xs sm:text-sm font-semibold text-slate-100 transition-colors"
                >
                  <ShieldAlert className="w-4 h-4 text-rose-300" />
                  Open Safety Hub
                </button>
              </div>
            </div>

            {/* Precision Automotive Telemetry HUD */}
            <div className="lg:col-span-5">
              <div className="relative rounded-2xl bg-[#04091a]/90 border border-cyan-400/20 p-5 overflow-hidden">
                <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300 mb-4">
                  <span className="inline-flex items-center gap-1.5">
                    <Radar className="w-3.5 h-3.5" />
                    MOBILITY TELEMETRY HUD
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                    PROTOTYPE
                  </span>
                </div>

                {/* Animated Radar Core */}
                <div className="relative h-40 flex items-center justify-center my-2">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
                    className="absolute w-36 h-36 rounded-full border border-dashed border-cyan-400/25"
                  />
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                    className="absolute w-24 h-24 rounded-full border border-blue-400/30"
                  />
                  <div className="relative z-10 w-14 h-14 rounded-2xl fr-glass-active flex items-center justify-center text-cyan-300">
                    <Navigation className="w-6 h-6" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/10 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <p className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1">
                      <Car className="w-3 h-3 text-cyan-300" /> Active Vehicle
                    </p>
                    <p className="font-semibold text-white mt-0.5 truncate">
                      {activeVehicle ? activeVehicle.label : 'Add Vehicle'}
                    </p>
                  </div>
                  <a
                    href="tel:112"
                    className="p-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-400/25 transition-colors"
                  >
                    <p className="text-[10px] font-mono uppercase text-rose-300 flex items-center gap-1">
                      <PhoneCall className="w-3 h-3" /> India Emergency
                    </p>
                    <p className="font-bold text-white mt-0.5">Dial 112 Direct</p>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Primary Customer Services */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-widest text-slate-400">
              Customer Mobility & Safety Services
            </h2>
            <span className="text-[11px] font-mono text-cyan-300/80 hidden sm:inline">
              PAGE-BY-PAGE WORKFLOWS
            </span>
          </div>
          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {customerEntries.map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.to}>
                  <GlassCard
                    active={item.highlight}
                    interactive
                    onClick={() => navigate(item.to)}
                    className="p-6 h-full"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-xl bg-cyan-400/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-mono tracking-wider text-cyan-300 bg-cyan-400/10 border border-cyan-400/20 px-2.5 py-1 rounded-full">
                        {item.meta}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white mt-4">{item.title}</h3>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{item.sub}</p>
                    <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                      Open Module <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </GlassCard>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </section>

        {/* Role Portals */}
        <section className="space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-widest text-slate-400">
            Operations & Administration Portals
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {portalEntries.map((item) => {
              const Icon = item.icon;
              return (
                <GlassCard
                  key={item.to}
                  interactive
                  onClick={() => navigate(item.to)}
                  className="p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-blue-300 shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-slate-300">
                            {item.tag}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">{item.sub}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>

        {/* Verified Architecture Capabilities Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {[
            { label: 'PostGIS 10 km Geo-Match', sub: 'Verified provider radius' },
            { label: 'RLS + Audit Ledger', sub: 'Fail-closed role security' },
            { label: 'EN / HI / TE Voice', sub: 'Multilingual AI support' },
            { label: 'Offline Draft Sync', sub: 'Idempotent retry queue' },
          ].map((cap) => (
            <div
              key={cap.label}
              className="px-4 py-3 rounded-xl bg-white/[0.02] border border-white/[0.07] flex items-center gap-2.5"
            >
              <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{cap.label}</p>
                <p className="text-[11px] text-slate-400 truncate">{cap.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </FadeSlide>
    </PageShell>
  );
}
