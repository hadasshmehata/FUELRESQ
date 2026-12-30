import { Link } from 'react-router-dom';
import { PageShell } from '../components/layout/PageShell';
import { GlassCard } from '../components/ui/GlassCard';
import { FadeSlide } from '../components/ui/MotionPrimitives';

export function NotFoundPage() {
  return (
    <PageShell crumbs={[{ label: 'Home', to: '/' }, { label: 'Not Found' }]}>
      <FadeSlide className="max-w-md mx-auto py-8">
        <GlassCard className="p-8 text-center space-y-4">
          <p className="text-4xl font-extrabold text-cyan-400">404</p>
          <h1 className="text-lg font-bold text-white">Page Not Found</h1>
          <p className="text-xs text-slate-400">
            The route you requested does not exist in FUELRESQ.
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
          >
            Return to Homepage
          </Link>
        </GlassCard>
      </FadeSlide>
    </PageShell>
  );
}
