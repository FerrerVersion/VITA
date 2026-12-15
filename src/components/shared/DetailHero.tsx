import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { BlobImage } from '@/components/ui/Media';
import { Lightbox } from './Lightbox';
import { cn } from '@/utils/cn';

/** Cabecera visual para páginas de detalle (viajes, mascotas, vehículos, objetivos…). */
export function DetailHero({ back, photos, color = 'var(--accent)', title, subtitle, badges, actions, children, icon }: { back: string; photos?: string[]; color?: string; title: ReactNode; subtitle?: ReactNode; badges?: ReactNode; actions?: ReactNode; children?: ReactNode; icon?: ReactNode }) {
  const nav = useNavigate();
  const [lb, setLb] = useState<number | null>(null);
  const cover = photos?.[0];
  return (
    <motion.header initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative mb-5 overflow-hidden rounded-3xl">
      <div className={cn('relative', cover ? 'h-56 sm:h-72' : 'h-40 sm:h-48')} style={{ background: `linear-gradient(135deg, ${color}, color-mix(in oklab, ${color} 50%, #101311))` }}>
        {cover && (
          <button type="button" onClick={() => setLb(0)} className="absolute inset-0" aria-label="Ver fotografías">
            <BlobImage id={cover} variant="full" className="size-full" />
          </button>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/20" />
        <button type="button" onClick={() => nav(back)} aria-label="Volver" className="absolute top-3 left-3 flex size-10 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur hover:bg-black/45">
          <ChevronLeft size={22} />
        </button>
        {actions && <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-black/30 p-0.5 text-white backdrop-blur [&_button]:text-white">{actions}</div>}
        {(photos?.length ?? 0) > 1 && <span className="absolute right-4 bottom-4 rounded-full bg-black/40 px-2.5 py-1 text-xs font-bold text-white backdrop-blur">{photos!.length} fotos</span>}
        <div className="pointer-events-none absolute right-4 bottom-4 left-4 text-white sm:right-6 sm:bottom-6 sm:left-6">
          <div className="flex items-end gap-3">
            {icon}
            <div className="min-w-0">
              {badges && <div className="pointer-events-auto mb-2 flex flex-wrap gap-1.5">{badges}</div>}
              <h1 className="truncate font-serif text-3xl leading-tight font-semibold sm:text-4xl">{title}</h1>
              {subtitle && <p className="mt-0.5 truncate text-sm opacity-90">{subtitle}</p>}
            </div>
          </div>
        </div>
      </div>
      {children}
      <Lightbox photos={photos ?? []} index={lb} onChange={setLb} />
    </motion.header>
  );
}

export function InfoGrid({ items }: { items: { label: string; value: ReactNode; hidden?: boolean }[] }) {
  const visible = items.filter((i) => !i.hidden && i.value !== undefined && i.value !== null && i.value !== '');
  if (!visible.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {visible.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs font-semibold text-muted">{i.label}</dt>
          <dd className="truncate text-[15px] font-semibold">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
