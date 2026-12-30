import { ReactNode, useEffect, useState } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';

export const FR_EASE = [0.22, 1, 0.36, 1] as const;

export function FadeSlide({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.38, delay, ease: FR_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScrollReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45, delay, ease: FR_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGroup({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.06 } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.38, ease: FR_EASE } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({
  value,
  decimals = 0,
}: {
  value: number;
  decimals?: number;
}) {
  const spring = useSpring(0, { stiffness: 75, damping: 18 });
  const display = useTransform(spring, (latest) => latest.toFixed(decimals));
  const [text, setText] = useState(value.toFixed(decimals));

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useEffect(() => {
    return display.on('change', (v) => setText(v));
  }, [display]);

  return <span>{text}</span>;
}

/**
 * Split-weight numeric readout inspired by high-contrast fintech cards
 * (e.g. bright integer + muted decimal/unit).
 */
export function SplitMetric({
  prefix = '',
  major,
  minor = '',
  unit = '',
  size = 'lg',
}: {
  prefix?: string;
  major: string | number;
  minor?: string;
  unit?: string;
  size?: 'md' | 'lg' | 'xl';
}) {
  const sizes = {
    md: 'text-2xl',
    lg: 'text-4xl',
    xl: 'text-5xl',
  }[size];

  return (
    <div className={`font-sans font-bold tracking-tight text-white tabular-nums ${sizes}`}>
      {prefix && <span className="text-slate-400 font-semibold mr-0.5">{prefix}</span>}
      <span>{major}</span>
      {minor && <span className="text-slate-400 font-medium">{minor}</span>}
      {unit && <span className="text-sm font-medium text-cyan-300 ml-1.5">{unit}</span>}
    </div>
  );
}
