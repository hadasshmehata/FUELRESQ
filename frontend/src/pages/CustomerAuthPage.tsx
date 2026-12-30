import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Loader2, Sparkles, ShieldAlert } from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard, DemoBadge } from '../components/ui/GlassCard';
import { FadeSlide } from '../components/ui/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export function CustomerAuthPage() {
  const { setCustomerSession } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  const handleResetPassword = async () => {
    setError('');
    setResetMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setError('Enter your email address first to reset your password.');
      return;
    }
    if (isSupabaseConfigured && supabase) {
      const { error: err } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      if (err) {
        setError(err.message);
        return;
      }
      setResetMsg(`Password reset email sent to ${cleanEmail}.`);
    } else {
      setResetMsg(`Prototype mode: password reset link simulated for ${cleanEmail}.`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@') || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        if (mode === 'register') {
          const { data, error: err } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: { data: { full_name: fullName.trim() } },
          });
          if (err) throw err;
          if (data.user) {
            setCustomerSession({ email: cleanEmail, name: fullName.trim() || cleanEmail });
            navigate('/', { replace: true });
          }
        } else {
          const { data, error: err } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (err) throw err;
          if (data.user) {
            setCustomerSession({ email: cleanEmail, name: fullName.trim() || cleanEmail });
            navigate('/', { replace: true });
          }
        }
      } else {
        setCustomerSession({
          email: cleanEmail,
          name: fullName.trim() || 'Aarav Rao (Demo Customer)',
        });
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: 'Customer Sign In' }]}>
      <FadeSlide className="max-w-md mx-auto py-4">
        <GlassCard className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-400/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-base font-bold text-white">
                  Customer {mode === 'login' ? 'Sign In' : 'Registration'}
                </h1>
                <p className="text-[11px] text-slate-400">
                  {isSupabaseConfigured ? 'Supabase Auth Connected' : 'Prototype Mode (Simulated Auth)'}
                </p>
              </div>
            </div>
            <DemoBadge label={isSupabaseConfigured ? 'SUPABASE' : 'DEMO'} />
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label className="text-xs text-slate-400 block mb-1">Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Rao"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
                />
              </div>
            )}
            <div>
              <label className="text-xs text-slate-400 block mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@demo.test"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white"
              />
            </div>
            {error && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {resetMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200">
                {resetMsg}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setEmail('customer@demo.test');
                setPassword('demo-pass-123');
                setFullName('Aarav Rao');
                setError('');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 font-medium"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Use DEMO Customer
            </button>
            <button
              type="button"
              onClick={() => void handleResetPassword()}
              className="text-xs text-slate-400 hover:text-cyan-300"
            >
              Forgot Password?
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
                setResetMsg('');
              }}
              className="text-xs text-slate-400 hover:text-white"
            >
              {mode === 'login' ? 'Register' : 'Sign In'}
            </button>
          </div>
        </GlassCard>
      </FadeSlide>
    </PageShell>
  );
}
