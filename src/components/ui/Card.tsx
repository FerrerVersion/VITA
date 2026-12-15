import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Card({ className, children, interactive, ...rest }: HTMLMotionProps<'div'> & { interactive?: boolean }) {
  return (
    <motion.div
      whileHover={interactive ? { y: -2 } : undefined}
      whileTap={interactive ? { scale: 0.99 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className={cn('card', interactive && 'cursor-pointer transition-shadow hover:shadow-lift', className)}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function SectionTitle({ title, action, to, count, className }: { title: ReactNode; action?: ReactNode; to?: string; count?: number; className?: string }) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-tight text-ink">
        {title}
        {count !== undefined && count > 0 && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted tabular">{count}</span>}
      </h2>
      {action}
      {to && !action && (
        <Link to={to} className="flex items-center gap-0.5 text-[13px] font-semibold text-accent-ink hover:underline">
          Ver todo <ChevronRight size={15} />
        </Link>
      )}
    </div>
  );
}

export function Stat({ label, value, hint, color, icon: Icon }: { label: string; value: ReactNode; hint?: ReactNode; color?: string; icon?: React.ComponentType<{ size?: number; style?: React.CSSProperties }> }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted">
        {Icon && <Icon size={15} style={{ color }} />}
        {label}
      </div>
      <div className="mt-1.5 text-xl font-bold tracking-tight text-ink tabular">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}
