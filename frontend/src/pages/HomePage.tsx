import { useNavigate } from 'react-router-dom';
import {
  Fuel,
  Wrench,
  ShieldAlert,
  Building2,
  Navigation,
  LayoutDashboard,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard, DemoBadge } from '../components/ui/GlassCard';
import { FadeSlide } from '../components/ui/MotionPrimitives';
import { useApp } from '../context/AppContext';

export function HomePage() {
  const navigate = useNavigate();
  const { t } = useApp();

  const customerEntries = [
    {
      to: '/fuel',
      title: t.ctaFuel,
      sub: t.ctaFuelSub,
      meta: '~14–20 min',
      icon: Fuel,
      highlight: true,
    },
    {
      to: '/roadside',
      title: t.ctaRoadside,
      sub: t.ctaRoadsideSub,
      meta: '~18–26 min',
      icon: Wrench,
      highlight: false,
    },
    {
      to: '/safe',
      title: t.navSafe,
      sub: 'SOS, Trusted Contacts & Consent Sharing',
      meta: 'Safety First',
      icon: ShieldAlert,
      highlight: false,
    },
  ];

  const portalEntries = [
    {
      to: '/supplier',
      title: t.navSupplier,
      sub: 'Fuel station queue, availability & service radius',
      icon: Building2,
    },
    {
      to: '/partner',
      title: t.navPartner,
      sub: 'Assigned requests, navigation & completion',
      icon: Navigation,
    },
    {
      to: '/admin',
      title: 'Admin Access',
      sub: 'Verification, monitoring, complaints & audit logs',
      icon: LayoutDashboard,
    },
  ];

  return (
    <PageShell hideBack>
      <FadeSlide className="space-y-8">
        {/* Clean Customer-Focused Hero */}
        <GlassCard className="p-7 sm:p-10 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-cyan-300 bg-cyan-400/10 border border-cyan-400/25 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              {t.heroBadge}
            </span>
            <DemoBadge />
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-white mt-5 leading-tight max-w-3xl">
            {t.heroTitle1}
            <span className="block text-cyan-300">{t.heroTitle2}</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-3 max-w-2xl">{t.heroSub}</p>
        </GlassCard>

        {/* Primary Customer Services */}
        <section className="space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Customer Mobility & Safety Services
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {customerEntries.map((item) => {
              const Icon = item.icon;
              return (
                <GlassCard
                  key={item.to}
                  active={item.highlight}
                  interactive
                  onClick={() => navigate(item.to)}
                  className="p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-cyan-400/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-mono text-cyan-300">{item.meta}</span>
                  </div>
                  <h3 className="text-lg font-bold text-white mt-4">{item.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{item.sub}</p>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                    Open <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>

        {/* Role Portals */}
        <section className="space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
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
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-blue-300">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">{item.title}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">{item.sub}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>
      </FadeSlide>
    </PageShell>
  );
}
