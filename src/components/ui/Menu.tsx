import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
}
export type MenuEntry = MenuItem | 'divider';

interface Pos {
  x: number;
  y: number;
}

function MenuPanel({ items, pos, onClose }: { items: MenuEntry[]; pos: Pos; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [adjusted, setAdjusted] = useState(pos);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setAdjusted({
      x: Math.max(8, Math.min(pos.x, window.innerWidth - r.width - 8)),
      y: pos.y + r.height > window.innerHeight - 8 ? Math.max(8, pos.y - r.height) : pos.y,
    });
  }, [pos]);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const btns = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])];
        const i = btns.indexOf(document.activeElement as HTMLButtonElement);
        btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length]?.focus();
      }
    };
    setTimeout(() => ref.current?.querySelector<HTMLButtonElement>('button')?.focus(), 10);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);
  return (
    <motion.div
      ref={ref}
      role="menu"
      initial={{ opacity: 0, scale: 0.95, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.1 } }}
      transition={{ type: 'spring', stiffness: 600, damping: 35 }}
      style={{ left: adjusted.x, top: adjusted.y, transformOrigin: 'top left' }}
      className="fixed z-[80] max-w-[calc(100vw-16px)] min-w-[200px] overflow-hidden rounded-2xl border border-line bg-elev p-1.5 shadow-lift"
    >
      {items.map((it, i) =>
        it === 'divider' ? (
          <div key={`d${i}`} className="my-1 h-px bg-line" />
        ) : it.hidden ? null : (
          <button
            key={it.label}
            role="menuitem"
            type="button"
            disabled={it.disabled}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              it.onSelect();
            }}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors outline-none disabled:opacity-40',
              it.danger ? 'text-danger hover:bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] focus:bg-[color-mix(in_oklab,var(--danger)_10%,transparent)]' : 'text-ink hover:bg-surface-2 focus:bg-surface-2',
            )}
          >
            {it.icon && <it.icon size={17} className={it.danger ? '' : 'text-muted'} />}
            {it.label}
          </button>
        ),
      )}
    </motion.div>
  );
}

/** Menú desplegable con botón "más" o disparador propio. */
export function Menu({ items, trigger, label = 'Más opciones', className }: { items: MenuEntry[]; trigger?: (open: (e: React.MouseEvent) => void) => ReactNode; label?: string; className?: string }) {
  const [pos, setPos] = useState<Pos | null>(null);
  const open = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPos({ x: r.right - 200, y: r.bottom + 6 });
  };
  return (
    <>
      {trigger ? (
        trigger(open)
      ) : (
        <button type="button" aria-label={label} aria-haspopup="menu" onClick={open} className={cn('flex size-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink', className)}>
          <Ellipsis size={18} />
        </button>
      )}
      {createPortal(<AnimatePresence>{pos && <MenuPanel items={items} pos={pos} onClose={() => setPos(null)} />}</AnimatePresence>, document.body)}
    </>
  );
}

/** Menú contextual: clic derecho en escritorio y pulsación larga en móvil. */
export function useContextMenu(items: MenuEntry[]) {
  const [pos, setPos] = useState<Pos | null>(null);
  const timer = useRef<number | null>(null);
  const start = useRef<Pos | null>(null);
  const handlers = {
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      setPos({ x: e.clientX, y: e.clientY });
    },
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY };
      timer.current = window.setTimeout(() => {
        navigator.vibrate?.(12);
        setPos({ x: t.clientX, y: t.clientY });
      }, 520);
    },
    onTouchMove: (e: React.TouchEvent) => {
      const t = e.touches[0];
      if (start.current && (Math.abs(t.clientX - start.current.x) > 8 || Math.abs(t.clientY - start.current.y) > 8) && timer.current) clearTimeout(timer.current);
    },
    onTouchEnd: () => timer.current && clearTimeout(timer.current),
  };
  const menu = createPortal(<AnimatePresence>{pos && <MenuPanel items={items} pos={pos} onClose={() => setPos(null)} />}</AnimatePresence>, document.body);
  return { handlers, menu };
}
