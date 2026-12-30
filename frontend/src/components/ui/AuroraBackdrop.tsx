import { motion } from 'framer-motion';

export function AuroraBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      <motion.div
        animate={{
          x: ['-6%', '6%', '-6%'],
          y: ['-4%', '5%', '-4%'],
          scale: [1, 1.08, 1],
        }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-40 left-1/4 w-[580px] h-[580px] rounded-full opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(34,211,238,0.28) 0%, rgba(37,99,235,0.16) 45%, transparent 72%)',
          filter: 'blur(64px)',
        }}
      />
      <motion.div
        animate={{
          x: ['8%', '-8%', '8%'],
          y: ['6%', '-5%', '6%'],
          scale: [1.05, 0.96, 1.05],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1/3 -right-32 w-[520px] h-[520px] rounded-full opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.3) 0%, rgba(79,70,229,0.14) 50%, transparent 75%)',
          filter: 'blur(72px)',
        }}
      />
    </div>
  );
}
