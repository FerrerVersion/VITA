import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { useFileUrl } from '@/storage/files';

/** Visor a pantalla completa con gestos de deslizamiento y teclado. */
export function Lightbox({ photos, index, onChange }: { photos: string[]; index: number | null; onChange: (i: number | null) => void }) {
  const [dir, setDir] = useState(0);
  const go = (d: number) => {
    if (index === null) return;
    const next = index + d;
    if (next < 0 || next >= photos.length) return;
    setDir(d);
    onChange(next);
  };
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'Escape') onChange(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -80 || info.velocity.x < -500) go(1);
    else if (info.offset.x > 80 || info.velocity.x > 500) go(-1);
    else if (info.offset.y > 140) onChange(null);
  };
  return createPortal(
    <AnimatePresence>
      {index !== null && photos[index] && (
        <motion.div className="fixed inset-0 z-[95] flex items-center justify-center bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-label="Visor de fotografías">
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div
              key={photos[index]}
              custom={dir}
              initial={{ x: dir * 300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: dir * -300, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              drag
              dragSnapToOrigin
              dragElastic={0.6}
              onDragEnd={onDragEnd}
              className="flex size-full touch-none items-center justify-center"
            >
              <FullImage id={photos[index]} />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[calc(env(safe-area-inset-top)+12px)] text-white">
            <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold backdrop-blur">{index + 1} / {photos.length}</span>
            <IconButton icon={X} label="Cerrar" onClick={() => onChange(null)} className="bg-white/15 text-white hover:bg-white/25 hover:text-white" />
          </div>
          {index > 0 && <IconButton icon={ChevronLeft} label="Anterior" onClick={() => go(-1)} className="absolute left-3 hidden bg-white/15 text-white hover:bg-white/25 hover:text-white sm:flex" size="lg" />}
          {index < photos.length - 1 && <IconButton icon={ChevronRight} label="Siguiente" onClick={() => go(1)} className="absolute right-3 hidden bg-white/15 text-white hover:bg-white/25 hover:text-white sm:flex" size="lg" />}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function FullImage({ id }: { id: string }) {
  const thumb = useFileUrl(id, 'thumb');
  const full = useFileUrl(id, 'full');
  const src = full ?? thumb;
  return src ? <img src={src} alt="" draggable={false} className="max-h-full max-w-full object-contain select-none" /> : <span className="size-8 animate-spin rounded-full border-2 border-white/60 border-t-transparent" />;
}
