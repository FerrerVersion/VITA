import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <div className={cn('mx-auto w-full px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+10rem)] sm:px-6 lg:px-10 lg:pt-8 lg:pb-16', wide ? 'max-w-[1400px]' : 'max-w-[1180px]', className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions, back, icon: Icon, color, className }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: string | boolean; icon?: React.ComponentType<{ size?: number; strokeWidth?: number }>; color?: string; className?: string }) {
  const nav = useNavigate();
  return (
    <motion.header initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className={cn('mb-5 flex flex-wrap items-end justify-between gap-3 lg:mb-7', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {back && (
          <button type="button" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Volver" className="-ml-1.5 flex size-10 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-2">
            <ChevronLeft size={22} />
          </button>
        )}
        {Icon && (
          <span className="hidden size-11 shrink-0 items-center justify-center rounded-2xl sm:flex" style={{ background: `color-mix(in oklab, ${color ?? 'var(--accent)'} 14%, transparent)`, color: `color-mix(in oklab, ${color ?? 'var(--accent)'} 80%, var(--text))` }}>
            <Icon size={22} strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-[26px] leading-tight font-bold tracking-tight text-ink lg:text-[30px]">{title}</h1>
          {subtitle && <p className="mt-0.5 truncate text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </motion.header>
  );
}

/** Contenedor que anima la aparición progresiva de sus hijos. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}>
      {children}
    </motion.div>
  );
}

export const staggerItem = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const } },
};
