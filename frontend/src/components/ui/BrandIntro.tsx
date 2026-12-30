import { motion, AnimatePresence } from 'framer-motion';
import { Fuel, ShieldCheck, ArrowRight } from 'lucide-react';
import { FR_EASE } from './MotionPrimitives';

export function BrandIntro({
  visible,
  onComplete,
}: {
  visible: boolean;
  onComplete: () => void;
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.45, ease: FR_EASE }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040814] overflow-hidden px-6"
        >
          {/* Animated radial horizon */}
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1.15 }}
            transition={{ duration: 1.1, ease: FR_EASE }}
            className="absolute w-[620px] h-[620px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(34,211,238,0.22) 0%, rgba(37,99,235,0.16) 40%, transparent 72%)',
              filter: 'blur(24px)',
            }}
          />

          {/* Logo emblem */}
          <motion.div
            initial={{ scale: 0.65, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: FR_EASE }}
            className="relative flex items-center justify-center w-20 h-20 rounded-3xl fr-glass-active mb-6"
          >
            <Fuel className="w-9 h-9 text-cyan-300" />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
              className="absolute -inset-2 rounded-[28px] border border-cyan-400/20 border-t-cyan-300/60"
            />
          </motion.div>

          {/* Wordmark */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2, ease: FR_EASE }}
            className="text-center relative"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-mono tracking-widest text-cyan-300 uppercase mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              India Mobility Ecosystem · Prototype
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
              FUEL<span className="text-cyan-400">RESQ</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-2">
              Fuel at Your Door. Help on Your Way.
            </p>
          </motion.div>

          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.45, ease: FR_EASE }}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={onComplete}
            className="relative mt-8 inline-flex items-center gap-2.5 px-6 py-3 rounded-xl fr-cta-gradient text-sm font-semibold text-white"
          >
            Enter Prototype
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
