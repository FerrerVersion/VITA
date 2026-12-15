import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, CircleCheck, Images, Plus, ShoppingBasket, Sparkles, StickyNote, Wallet, type LucideIcon } from 'lucide-react';
import { openForm } from '@/components/shared/formStore';
import { taskDef } from '@/features/tasks/def';
import { shoppingItemDef } from '@/features/shopping/def';
import { eventDef } from '@/features/calendar/def';
import { noteDef } from '@/features/notes/def';
import { expenseDef } from '@/features/finances/def';
import { planDef } from '@/features/plans/def';
import { memoryDef } from '@/features/memories/def';
import type { EntityDef } from '@/components/shared/types';
import { cn } from '@/utils/cn';

export const QUICK_ACTIONS: { label: string; icon: LucideIcon; color: string; def: EntityDef }[] = [
  { label: 'Tarea', icon: CircleCheck, color: '#4F7063', def: taskDef },
  { label: 'Producto', icon: ShoppingBasket, color: '#6E9E7A', def: shoppingItemDef },
  { label: 'Evento', icon: CalendarDays, color: '#8298C5', def: eventDef },
  { label: 'Nota', icon: StickyNote, color: '#C9A15A', def: noteDef },
  { label: 'Gasto', icon: Wallet, color: '#D65C5C', def: expenseDef },
  { label: 'Plan', icon: Sparkles, color: '#9A86C5', def: planDef },
  { label: 'Recuerdo', icon: Images, color: '#C58C6E', def: memoryDef },
];

/** Botón flotante de creación rápida con menú radial-lista animado. */
export function QuickCreate({ variant = 'fab' }: { variant?: 'fab' | 'sidebar' | 'sidebar-collapsed' }) {
  const [open, setOpen] = useState(false);
  const panel = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.div
            className={cn('absolute flex flex-col gap-2', variant === 'fab' ? 'right-4 bottom-[calc(env(safe-area-inset-bottom)+156px)] items-end' : 'top-24 left-5 items-start lg:left-6')}
            initial="hidden"
            animate="show"
            exit="hidden"
            variants={{ hidden: { transition: { staggerChildren: 0.02, staggerDirection: -1 } }, show: { transition: { staggerChildren: 0.035 } } }}
          >
            {QUICK_ACTIONS.map((a) => (
              <motion.button
                key={a.label}
                type="button"
                variants={{ hidden: { opacity: 0, y: 12, scale: 0.9 }, show: { opacity: 1, y: 0, scale: 1 } }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setOpen(false);
                  openForm(a.def);
                }}
                className="flex items-center gap-3 rounded-2xl bg-elev py-2.5 pr-5 pl-2.5 text-[15px] font-semibold text-ink shadow-lift"
              >
                <span className="flex size-9 items-center justify-center rounded-xl text-white" style={{ background: a.color }}>
                  <a.icon size={18} />
                </span>
                {a.label}
              </motion.button>
            ))}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (variant !== 'fab')
    return (
      <>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => setOpen(true)}
          aria-label="Crear"
          className={cn('flex items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-white shadow-[0_8px_20px_-8px_var(--accent)] transition-colors hover:bg-accent-strong', variant === 'sidebar' ? 'h-10 w-full text-sm' : 'size-10')}
        >
          <Plus size={18} strokeWidth={2.5} />
          {variant === 'sidebar' && 'Crear'}
        </motion.button>
        {createPortal(panel, document.body)}
      </>
    );

  return (
    <>
      <motion.button
        type="button"
        aria-label={open ? 'Cerrar' : 'Creación rápida'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        whileTap={{ scale: 0.9 }}
        animate={{ rotate: open ? 45 : 0 }}
        data-hide-on-keyboard
        data-fab
        className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[71] flex size-14 items-center justify-center rounded-2xl bg-accent text-white shadow-[0_12px_28px_-8px_var(--accent)] lg:hidden"
      >
        <Plus size={26} strokeWidth={2.4} />
      </motion.button>
      {createPortal(panel, document.body)}
    </>
  );
}
