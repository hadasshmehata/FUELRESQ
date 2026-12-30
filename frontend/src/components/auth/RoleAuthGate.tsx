import { ReactNode, useState } from 'react';
import { Lock, ShieldAlert, Loader2, LogOut, Sparkles } from 'lucide-react';
import { GlassCard, DemoBadge } from '../ui/GlassCard';
import { FadeSlide } from '../ui/MotionPrimitives';
import { MODULE_TEXT, getModuleLang } from '../../i18n/moduleTranslations';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

export type PortalRole = 'supplier' | 'partner' | 'admin';

export interface RoleSession {
  email: string;
  name: string;
  role: PortalRole;
  extra?: string;
}

const DEMO_ACCOUNTS: Record<PortalRole, { email: string; name: string; extra: string }> = {
  supplier: {
    email: 'bunk@demo.test',
    name: 'DEMO Fuel Point Manager',
    extra: 'DEMO Fuel Point (not real)',
  },
  partner: {
    email: 'delivery@demo.test',
    name: 'DEMO Delivery & Roadside Partner',
    extra: 'Delivery / Mechanic',
  },
  admin: {
    email: 'admin@demo.test',
    name: 'FUELRESQ Platform Admin',
    extra: 'Super Admin (Demo)',
  },
};

export function RoleAuthGate({
  portalRole,
  lang,
  session,
  onLogin,
  onLogout,
  children,
}: {
  portalRole: PortalRole;
  lang: string;
  session: RoleSession | null;
  onLogin: (s: RoleSession) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const t = MODULE_TEXT[getModuleLang(lang)].auth;
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [extra, setExtra] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (session && session.role === portalRole) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-semibold text-white">{session.name}</span>
            <span className="font-mono text-slate-400">({session.email})</span>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.logout}
          </button>
        </div>
        {children}
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (cleanEmail.startsWith('customer@')) {
      setError(t.unauthorized);
      return;
    }
    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        if (mode === 'register') {
          const { error: signUpErr } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: { data: { full_name: fullName.trim() } },
          });
          if (signUpErr) throw signUpErr;
        } else {
          const { error: signInErr } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (signInErr) throw signInErr;
        }

        const { data: roleData, error: roleErr } = await supabase.rpc('my_role');
        if (roleErr) throw roleErr;
        const allowedMap: Record<PortalRole, string[]> = {
          supplier: ['bunk_worker'],
          partner: ['delivery', 'mechanic'],
          admin: ['admin'],
        };
        if (!allowedMap[portalRole].includes(String(roleData))) {
          await supabase.auth.signOut();
          setError(t.unauthorized);
          return;
        }
      } else {
        const demoAllowlist: Record<PortalRole, string[]> = {
          supplier: ['bunk@demo.test'],
          partner: ['delivery@demo.test', 'mechanic@demo.test'],
          admin: ['admin@demo.test'],
        };
        if (!demoAllowlist[portalRole].includes(cleanEmail)) {
          setError(t.unauthorized);
          return;
        }
      }

      onLogin({
        email: cleanEmail,
        name: fullName.trim() || DEMO_ACCOUNTS[portalRole].name,
        role: portalRole,
        extra: extra.trim() || DEMO_ACCOUNTS[portalRole].extra,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    const demo = DEMO_ACCOUNTS[portalRole];
    setEmail(demo.email);
    setPassword('demo-pass-123');
    setFullName(demo.name);
    setExtra(demo.extra);
    setError('');
  };

  return (
    <FadeSlide className="max-w-md mx-auto py-4">
      <GlassCard className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-400/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white capitalize">
                {portalRole} · {mode === 'login' ? t.loginTitle : t.registerTitle}
              </h2>
              <p className="text-[11px] text-slate-400">{t.simNotice}</p>
            </div>
          </div>
          <DemoBadge label="RBAC" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {mode === 'register' && (
            <>
              <div>
                <label className="text-xs text-slate-400 block mb-1">{t.fullName}</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              {portalRole !== 'admin' && (
                <div>
                  <label className="text-xs text-slate-400 block mb-1">
                    {portalRole === 'supplier' ? t.businessName : t.partnerType}
                  </label>
                  <input
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                    placeholder={
                      portalRole === 'supplier' ? 'e.g. DEMO Fuel Station' : 'Delivery / Mechanic'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              )}
            </>
          )}

          <div>
            <label className="text-xs text-slate-400 block mb-1">{t.email}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={DEMO_ACCOUNTS[portalRole].email}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">{t.password}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {mode === 'login' ? t.signInBtn : t.registerBtn}
          </button>
        </form>

        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={fillDemo}
            className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 font-medium"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.demoFill}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
            className="text-xs text-slate-400 hover:text-white"
          >
            {mode === 'login' ? t.switchToRegister : t.switchToLogin}
          </button>
        </div>
      </GlassCard>
    </FadeSlide>
  );
}
