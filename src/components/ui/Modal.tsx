import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import { X } from 'lucide-react';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** En móvil se muestra como panel inferior (por defecto) o a pantalla completa. */
  mobile?: 'sheet' | 'full';
  hideClose?: boolean;
  className?: string;
}

const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl', full: 'sm:max-w-[min(1200px,95vw)]' };

let openCount = 0;

export function Modal({ open, onClose, title, description, children, footer, size = 'md', mobile = 'sheet', hideClose, className }: ModalProps) {
  const isMobile = useIsMobile();
  const drag = useDragControls();
  const panelRef = useRef<HTMLDivElement>(null);
  const sheet = isMobile && mobile === 'sheet';

  useEffect(() => {
    if (!open) return;
    openCount++;
    document.body.style.overflow = 'hidden';
    document.documentElement.classList.add('modal-open');
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => {
      const el = panelRef.current?.querySelector<HTMLElement>('[data-autofocus], input:not([type=hidden]):not([type=file]), textarea, select');
      if (el && !isMobile) el.focus();
      else panelRef.current?.focus();
    }, 60);
    return () => {
      openCount--;
      if (openCount <= 0) {
        document.body.style.overflow = '';
        document.documentElement.classList.remove('modal-open');
      }
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
      prev?.focus?.();
    };
  }, [open, onClose, isMobile]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center px-safe pb-[var(--kb-inset,0px)] sm:items-center sm:p-6" role="presentation">
          <motion.div className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            tabIndex={-1}
            className={cn(
              'relative flex w-full max-w-full min-w-0 flex-col bg-elev shadow-lift outline-none',
              sheet ? 'max-h-[calc(92dvh-var(--kb-inset,0px))] rounded-t-3xl pb-safe' : isMobile ? 'h-[calc(100dvh-var(--kb-inset,0px))] pt-safe pb-safe' : 'max-h-[88dvh] rounded-3xl border border-line',
              widths[size],
              className,
            )}
            initial={sheet || isMobile ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={sheet || isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={sheet || isMobile ? { y: '100%' } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38, mass: 0.9 }}
            drag={sheet ? 'y' : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={onDragEnd}
          >
            {sheet && (
              <div className="flex cursor-grab touch-none justify-center pt-2.5 pb-1 active:cursor-grabbing" onPointerDown={(e) => drag.start(e)}>
                <span className="h-1.5 w-10 rounded-full bg-line-strong" />
              </div>
            )}
            {(title || !hideClose) && (
              <div className={cn('flex items-start gap-3 px-5 sm:px-6', sheet ? 'pt-1 pb-3' : 'pt-5 pb-3')} onPointerDown={(e) => sheet && drag.start(e)}>
                <div className="min-w-0 flex-1">
                  {title && <h2 className="text-lg leading-tight font-bold tracking-tight text-ink">{title}</h2>}
                  {description && <p className="mt-1 text-sm text-muted">{description}</p>}
                </div>
                {!hideClose && (
                  <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-1 flex size-9 items-center justify-center rounded-full bg-surface-2 text-ink-2 transition-colors hover:bg-surface-3">
                    <X size={18} />
                  </button>
                )}
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3.5 sm:px-6">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
