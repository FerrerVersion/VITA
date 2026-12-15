import { create } from 'zustand';
import { AnimatePresence, motion } from 'motion/react';
import { CircleCheck, CircleAlert, Info, TriangleAlert } from 'lucide-react';
import { uuid } from '@/utils/id';

type Kind = 'success' | 'error' | 'info' | 'warning';
interface ToastItem {
  id: string;
  kind: Kind;
  message: string;
  action?: { label: string; onClick: () => void };
  duration: number;
}

interface ToastStore {
  toasts: ToastItem[];
  push: (t: Omit<ToastItem, 'id' | 'duration'> & { duration?: number }) => string;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastStore>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = uuid();
    const item = { duration: t.action ? 6000 : 3200, ...t, id };
    set({ toasts: [...get().toasts.slice(-2), item] });
    setTimeout(() => get().dismiss(id), item.duration);
    return id;
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),
}));

export const toast = {
  success: (message: string, action?: ToastItem['action']) => useToasts.getState().push({ kind: 'success', message, action }),
  error: (message: string) => useToasts.getState().push({ kind: 'error', message, duration: 5000 }),
  info: (message: string, action?: ToastItem['action']) => useToasts.getState().push({ kind: 'info', message, action }),
  warning: (message: string) => useToasts.getState().push({ kind: 'warning', message }),
};

const icons = { success: CircleCheck, error: CircleAlert, info: Info, warning: TriangleAlert };
const colors = { success: 'var(--success)', error: 'var(--danger)', info: 'var(--sky)', warning: 'var(--warning)' };

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = icons[t.kind];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95, transition: { duration: 0.15 } }}
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
              className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-ink py-3 pr-2 pl-4 text-bg shadow-lift"
              role="status"
            >
              <Icon size={19} style={{ color: colors[t.kind] }} className="shrink-0" />
              <p className="min-w-0 flex-1 text-sm font-medium">{t.message}</p>
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action!.onClick();
                    dismiss(t.id);
                  }}
                  className="rounded-lg px-3 py-1.5 text-sm font-bold text-[color-mix(in_oklab,var(--accent)_60%,white)] hover:bg-white/10"
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
