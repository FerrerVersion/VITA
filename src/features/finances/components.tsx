import { useEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, Star } from 'lucide-react';
import { Avatar } from '@/components/ui/Media';
import { AccountIcon } from '@/components/shared/AccountPicker';
import { ACCOUNT_TYPE_BY_VALUE } from '@/services/accounts';
import { usePeople } from '@/services/people';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import type { Account } from '@/types/entities';

/** Importe que se anima al cambiar (cuenta desde el valor anterior). */
export function AnimatedMoney({ value, currency, className }: { value: number; currency?: string; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (reduce || prev.current === value) {
      setShown(value);
      prev.current = value;
      return;
    }
    const ctrl = animate(prev.current, value, { duration: 0.7, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) });
    prev.current = value;
    return () => ctrl.stop();
  }, [value, reduce]);
  return <span className={cn('tabular', className)}>{formatMoney(shown, currency)}</span>;
}

/** Fotos de los titulares superpuestas. */
export function HolderAvatars({ ids, size = 24, ring = 'ring-surface' }: { ids: string[]; size?: number; ring?: string }) {
  const { get } = usePeople();
  return (
    <span className="flex -space-x-1.5">
      {ids.slice(0, 4).map((id) => {
        const p = get(id);
        return <Avatar key={id} photoId={p?.photoId} name={p?.name ?? '?'} emoji={p?.emoji} color={p?.color} size={size} className={cn('ring-2', ring)} />;
      })}
      {ids.length > 4 && <span className={cn('flex items-center justify-center rounded-full bg-surface-3 text-[10px] font-bold ring-2', ring)} style={{ width: size, height: size }}>+{ids.length - 4}</span>}
    </span>
  );
}

export function holderNames(ids: string[], name: (id: string) => string) {
  const n = ids.map(name);
  return n.length <= 2 ? n.join(' y ') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
}

/**
 * Tarjeta de cuenta con aspecto de tarjeta bancaria: color propio, saldo destacado,
 * titulares con foto y resumen del mes.
 */
export function AccountCard({ account, balance, income, expense, onClick, compact, className }: { account: Account; balance: number; income?: number; expense?: number; onClick?: () => void; compact?: boolean; className?: string }) {
  const { name } = usePeople();
  const T = ACCOUNT_TYPE_BY_VALUE[account.type] ?? ACCOUNT_TYPE_BY_VALUE.custom;
  const ids = account.holders.map((h) => h.personId);
  const Comp = onClick ? motion.button : motion.div;
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      whileHover={onClick ? { y: -3 } : undefined}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      className={cn('relative isolate flex w-full min-w-0 flex-col overflow-hidden rounded-3xl p-4 text-left text-white shadow-lift sm:p-5', compact ? 'min-h-[150px]' : 'min-h-[188px]', account.archived && 'opacity-70 saturate-50', className)}
      style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${account.color} 92%, white) 0%, ${account.color} 45%, color-mix(in oklab, ${account.color} 70%, black) 100%)` }}
    >
      <span aria-hidden className="absolute -top-16 -right-12 -z-10 size-48 rounded-full bg-white/15 blur-sm" />
      <span aria-hidden className="absolute -bottom-20 -left-10 -z-10 size-44 rounded-full bg-black/10" />
      <span className="flex min-w-0 items-start gap-3">
        <AccountIcon account={{ ...account, color: '#ffffff' }} size={38} className="bg-white/20! text-white" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="block truncate text-[15px] font-bold">{account.name}</span>
            {account.isDefault ? <Star size={12} className="shrink-0 fill-white/90 text-white/90" aria-label="Cuenta por defecto" /> : null}
          </span>
          <span className="block truncate text-xs text-white/75">{T.label}{account.archived ? ' · archivada' : ''}{!account.includeInTotal ? ' · fuera del total' : ''}</span>
        </span>
      </span>
      <span className="mt-auto block pt-4">
        <span className="block text-[11px] font-semibold tracking-wider text-white/70 uppercase">Saldo disponible</span>
        <AnimatedMoney value={balance} currency={account.currency} className="block truncate text-[28px] leading-tight font-bold tracking-tight sm:text-[30px]" />
      </span>
      <span className="mt-3 flex min-w-0 items-center gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <HolderAvatars ids={ids} size={22} ring="ring-white/40" />
          <span className="truncate text-xs text-white/85">{holderNames(ids, name)}</span>
        </span>
        {!compact && (income !== undefined || expense !== undefined) && (
          <span className="flex shrink-0 items-center gap-2 text-[11px] font-semibold text-white/90 tabular">
            <span className="flex items-center gap-0.5"><ArrowDownLeft size={12} /> {formatMoney(income ?? 0, account.currency, { compact: true })}</span>
            <span className="flex items-center gap-0.5"><ArrowUpRight size={12} /> {formatMoney(expense ?? 0, account.currency, { compact: true })}</span>
          </span>
        )}
      </span>
    </Comp>
  );
}
