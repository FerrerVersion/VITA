import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ImageIcon } from 'lucide-react';
import { useFileUrl } from '@/storage/files';
import { cn } from '@/utils/cn';
import { initials } from '@/utils/text';

/** Imagen guardada en IndexedDB con carga diferida (lazy) y aparición suave. */
export function BlobImage({ id, variant = 'thumb', className, alt = '', fit = 'cover', onClick }: { id?: string; variant?: 'thumb' | 'full'; className?: string; alt?: string; fit?: 'cover' | 'contain'; onClick?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) return setVisible(true);
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && (setVisible(true), io.disconnect()), { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const url = useFileUrl(id, variant, visible);
  return (
    <div ref={ref} className={cn('relative overflow-hidden bg-surface-2', className)} onClick={onClick}>
      {url ? (
        <motion.img src={url} alt={alt} draggable={false} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className={cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain')} />
      ) : (
        <div className="flex size-full items-center justify-center text-muted/50">{id ? <span className="size-full animate-pulse bg-surface-2" /> : <ImageIcon size={22} />}</div>
      )}
    </div>
  );
}

export function Avatar({ photoId, name, lastName, emoji, color, size = 40, className }: { photoId?: string; name?: string; lastName?: string; emoji?: string; color?: string; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: size * 0.4 };
  if (photoId)
    return (
      <div className={cn('shrink-0 overflow-hidden rounded-full', className)} style={style}>
        <BlobImage id={photoId} className="size-full" alt={name} />
      </div>
    );
  return (
    <div
      className={cn('flex shrink-0 items-center justify-center rounded-full font-bold text-white select-none', className)}
      style={{ ...style, background: emoji ? `color-mix(in oklab, ${color ?? 'var(--accent)'} 20%, var(--surface))` : `linear-gradient(135deg, ${color ?? 'var(--accent)'}, color-mix(in oklab, ${color ?? 'var(--accent)'} 70%, black))` }}
      aria-label={name}
    >
      {emoji ? <span style={{ fontSize: size * 0.52 }}>{emoji}</span> : initials(name, lastName)}
    </div>
  );
}
