import { Users } from 'lucide-react';
import { openMovement } from './dialogs';
import type { FinanceData } from './data';
import { MOVEMENT_TYPE_BY_VALUE } from '@/services/accounts';
import { signedAmount } from '@/services/finance';
import { formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import type { Transaction } from '@/types/entities';

/** Lista compacta de movimientos (resumen, inicio, detalle). */
export function MiniMovements({ items, data, hideAccount }: { items: Transaction[]; data: FinanceData; hideAccount?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((t) => {
        const T = MOVEMENT_TYPE_BY_VALUE[t.type] ?? MOVEMENT_TYPE_BY_VALUE.expense;
        const acc = t.accountId ? data.accMap.get(t.accountId) : undefined;
        const signed = t.accountId ? signedAmount(t) : -t.amount;
        return (
          <li key={t.id}>
            <button type="button" onClick={() => openMovement(t)} className="flex w-full min-w-0 items-center gap-3 py-2.5 text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `color-mix(in oklab, ${t.shared ? '#8298C5' : T.color} 15%, transparent)`, color: t.shared ? '#8298C5' : T.color }}>
                {t.shared ? <Users size={16} /> : <T.icon size={16} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{t.title}</span>
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                  {!hideAccount && acc && <span className="size-1.5 shrink-0 rounded-full" style={{ background: acc.color }} />}
                  <span className="truncate">{formatDate(t.date)}{!hideAccount ? ` · ${acc?.name ?? 'Fuera de VITA'}` : ` · ${T.label}`}</span>
                </span>
              </span>
              <span className={cn('shrink-0 text-sm font-bold tabular', signed > 0 ? 'text-success' : 'text-ink')}>{signed > 0 ? '+' : '−'}{formatMoney(Math.abs(signed), acc?.currency)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

