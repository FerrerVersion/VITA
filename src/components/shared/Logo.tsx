import { useId } from 'react';
import { motion } from 'motion/react';

/** Logotipo original de VITA: dos hojas que forman una V y un punto de armonía. */
export function LogoMark({ size = 36, animated = false, className }: { size?: number; animated?: boolean; className?: string }) {
  // Id único: si otra copia del logo está oculta (display:none), su degradado no se podría referenciar.
  const gid = `vita-g-${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#86A898" />
          <stop offset="1" stopColor="#3F5F53" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="128" fill={`url(#${gid})`} />
      <motion.path
        d="M256 396C188 352 132 268 146 150C232 168 276 262 256 396Z"
        fill="#F7F8F5"
        initial={animated ? { scale: 0.6, opacity: 0, rotate: -12 } : false}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        style={{ originX: '256px', originY: '396px' }}
        transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.15 }}
      />
      <motion.path
        d="M256 396C324 352 380 268 366 150C280 168 236 262 256 396Z"
        fill="#F7F8F5"
        fillOpacity={0.62}
        initial={animated ? { scale: 0.6, opacity: 0, rotate: 12 } : false}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        style={{ originX: '256px', originY: '396px' }}
        transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.3 }}
      />
      <motion.circle
        cx="256"
        cy="118"
        r="30"
        fill="#C9D3EC"
        initial={animated ? { scale: 0, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.55 }}
      />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={`font-serif text-[22px] leading-none font-semibold tracking-[0.18em] ${className ?? ''}`}>VITA</span>;
}
