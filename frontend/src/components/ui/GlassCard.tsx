import { ReactNode, useState } from 'react';
import { motion } from 'framer-motion';
import { FR_EASE } from './MotionPrimitives';

export function GlassCard({
  children,
  active = false,
  interactive = false,
  onClick,
  className = '',
}: {
  children: ReactNode;
  active?: boolean;
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);

  return (
    <motion.div
      onClick={onClick}
      onMouseMove={
        interactive
          ? (e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            }
          : undefined
      }
      onMouseLeave={interactive ? () => setSpot(null) : undefined}
      whileHover={interactive ? { y: -3, scale: 1.01 } : undefined}
      whileTap={interactive ? { scale: 0.985 } : undefined}
      transition={{ duration: 0.22, ease: FR_EASE }}
      className={`relative overflow-hidden rounded-2xl transition-colors duration-200 ${
        active ? 'fr-glass-active' : 'fr-glass'
      } ${interactive ? 'cursor-pointer' : ''} ${className}`}
    >
      {interactive && spot && (
        <div
          className="pointer-events-none absolute -inset-px opacity-70 transition-opacity duration-200"
          style={{
            background: `radial-gradient(240px circle at ${spot.x}px ${spot.y}px, rgba(34,211,238,0.16), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

export function RadioOptionCard({
  selected,
  onSelect,
  icon,
  title,
  subtitle,
  badge,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
}) {
  return (
    <GlassCard
      active={selected}
      interactive
      onClick={onSelect}
      className="p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
              selected
                ? 'bg-cyan-400/15 border-cyan-400/40 text-cyan-300'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-sm text-white truncate">{title}</p>
              {badge && (
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25">
                  {badge}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</p>
          </div>
        </div>
        <div
          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
            selected ? 'border-cyan-400 bg-cyan-400/15' : 'border-slate-600'
          }`}
        >
          {selected && (
            <motion.span
              layoutId="radio-dot"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="w-2.5 h-2.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]"
            />
          )}
        </div>
      </div>
    </GlassCard>
  );
}

export function DemoBadge({ label = 'DEMO · SIMULATED' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-amber-500/10 text-amber-300 border border-amber-400/25">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
      {label}
    </span>
  );
}
