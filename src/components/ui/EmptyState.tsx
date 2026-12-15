import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

export function EmptyState({ icon: Icon, title, description, action, color = 'var(--accent)', className, compact }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode; color?: string; className?: string; compact?: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cn('flex flex-col items-center text-center', compact ? 'px-4 py-6' : 'px-6 py-14', className)}
    >
      <div className={cn('relative mb-4 flex items-center justify-center', compact ? 'size-12' : 'size-20')}>
        <span className="absolute inset-0 rounded-[30%] opacity-15" style={{ background: color }} />
        <span className="absolute inset-2 rounded-[30%] opacity-10" style={{ background: color }} />
        <Icon size={compact ? 22 : 32} style={{ color }} strokeWidth={1.8} className="relative" />
      </div>
      <h3 className={cn('font-bold text-ink', compact ? 'text-[15px]' : 'text-lg')}>{title}</h3>
      {description && <p className={cn('mt-1 max-w-sm text-muted text-balance', compact ? 'text-[13px]' : 'text-sm')}>{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}
