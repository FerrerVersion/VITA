import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { Check, Globe } from 'lucide-react';
import { db } from '@/database/db';
import { BlobImage } from '@/components/ui/Media';
import { ACCOUNT_TYPE_BY_VALUE, getDefaultAccountId } from '@/services/accounts';
import { cn } from '@/utils/cn';
import type { Account } from '@/types/entities';

export function useAccounts(includeArchived = false) {
  return useLiveQuery(async () => {
    const list = await db.accounts.toArray();
    return list.filter((a) => includeArchived || !a.archived).sort((a, b) => (b.isDefault ?? 0) - (a.isDefault ?? 0) || (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  }, [includeArchived]);
}

/** Icono de cuenta: fotografía, emoji o icono del tipo, sobre su color. */
export function AccountIcon({ account, size = 36, className }: { account: Pick<Account, 'icon' | 'color' | 'photoId' | 'type'>; size?: number; className?: string }) {
  const T = ACCOUNT_TYPE_BY_VALUE[account.type] ?? ACCOUNT_TYPE_BY_VALUE.custom;
  return (
    <span className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-xl', className)} style={{ width: size, height: size, background: `color-mix(in oklab, ${account.color} 18%, transparent)`, color: account.color }}>
      {account.photoId ? <BlobImage id={account.photoId} className="size-full" /> : account.icon ? <span style={{ fontSize: size * 0.5 }} className="leading-none">{account.icon}</span> : <T.icon size={size * 0.5} />}
    </span>
  );
}

/**
 * Selector visual de cuenta. Sin valor, elige automáticamente la cuenta por defecto
 * (salvo que se permita «Fuera de VITA», p. ej. cuando pagó otra persona con su dinero).
 */
export function AccountSelect({ value, onChange, allowExternal, externalLabel = 'Fuera de VITA', exclude, invalid }: { value?: string; onChange: (v: string | undefined) => void; allowExternal?: boolean; externalLabel?: string; exclude?: string[]; invalid?: boolean }) {
  const accounts = useAccounts();
  const archivedCurrent = useLiveQuery(async () => (value ? db.accounts.get(value) : undefined), [value]);
  useEffect(() => {
    if (value || allowExternal) return;
    let alive = true;
    getDefaultAccountId().then((id) => alive && !exclude?.includes(id) && onChange(id));
    return () => {
      alive = false;
    };
  }, [value, allowExternal, exclude, onChange]);
  const list = [...(accounts ?? [])];
  if (archivedCurrent && !list.some((a) => a.id === archivedCurrent.id)) list.push(archivedCurrent);
  const shown = list.filter((a) => !exclude?.includes(a.id));
  return (
    <div role="radiogroup" className={cn('grid grid-cols-2 gap-2 sm:grid-cols-3', invalid && 'rounded-xl ring-2 ring-danger/50')}>
      {shown.map((a) => {
        const active = value === a.id;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(a.id)}
            className={cn('relative flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left transition-colors', active ? 'border-transparent' : 'border-line bg-surface hover:border-line-strong')}
            style={active ? { background: `color-mix(in oklab, ${a.color} 14%, var(--surface))`, boxShadow: `0 0 0 2px ${a.color}` } : undefined}
          >
            <AccountIcon account={a} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-ink">{a.name}</span>
              <span className="block truncate text-[11px] text-muted">{ACCOUNT_TYPE_BY_VALUE[a.type]?.label}{a.archived ? ' · archivada' : ''}</span>
            </span>
            {active && (
              <motion.span layoutId="account-check" className="flex size-4 shrink-0 items-center justify-center rounded-full text-white" style={{ background: a.color }}>
                <Check size={11} strokeWidth={3} />
              </motion.span>
            )}
          </button>
        );
      })}
      {allowExternal && (
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          onClick={() => onChange(undefined)}
          className={cn('flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left transition-colors', !value ? 'border-transparent bg-surface-2 ring-2 ring-ink/40' : 'border-dashed border-line-strong hover:bg-surface-2')}
        >
          <span className="flex size-[30px] shrink-0 items-center justify-center rounded-xl bg-surface-3 text-muted"><Globe size={15} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-ink">{externalLabel}</span>
            <span className="block truncate text-[11px] text-muted">No afecta a tus saldos</span>
          </span>
        </button>
      )}
    </div>
  );
}
