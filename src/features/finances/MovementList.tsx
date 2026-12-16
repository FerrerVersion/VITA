import { Repeat, Users, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/Field';
import { EntityList, IconTile, RowContent } from '@/components/shared/EntityList';
import { duplicate } from '@/components/shared/actions';
import { toast } from '@/components/ui/Toast';
import { expenseDef } from './def';
import { openMovement } from './dialogs';
import type { FinanceData } from './data';
import { MOVEMENT_TYPES, MOVEMENT_TYPE_BY_VALUE, duplicateTransfer } from '@/services/accounts';
import { myAmount, signedAmount } from '@/services/finance';
import { usePeople } from '@/services/people';
import { capitalize, fmt, formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import type { Transaction } from '@/types/entities';

/** Lista filtrable de movimientos (todas las cuentas o una concreta). */
export function MovementList({ items, data, accountScope, empty }: { items: Transaction[] | undefined; data: FinanceData; accountScope?: string; empty?: { title: string; description: string } }) {
  const { name } = usePeople();
  const categories = [...new Set((items ?? []).map((t) => t.category).filter(Boolean))];
  const people = [...new Set((items ?? []).map((t) => t.personId ?? 'me'))];
  const accName = (id?: string) => (id ? (data.accMap.get(id)?.name ?? 'Cuenta eliminada') : 'Fuera de VITA');

  const describe = (t: Transaction) => {
    if (t.transferId) {
      const tr = data.transferMap.get(t.transferId);
      if (tr) {
        if (tr.kind === 'contribution') return `Aportación de ${name(tr.personId)}${tr.fromAccountId ? ` desde ${accName(tr.fromAccountId)}` : ' (externa)'}`;
        const other = t.flow === 'out' ? tr.toAccountId : tr.fromAccountId;
        const label = tr.kind === 'settlement' ? 'Liquidación' : 'Transferencia';
        return other ? `${label} ${t.flow === 'out' ? 'a' : 'desde'} ${accName(other)}` : label;
      }
    }
    const parts = [!accountScope ? accName(t.accountId) : null, t.category, t.personId && t.personId !== 'me' ? name(t.personId) : null, t.shared ? `pagó ${name(t.payerId)}` : null];
    return parts.filter(Boolean).join(' · ');
  };

  return (
    <EntityList<Transaction>
      def={expenseDef}
      items={items}
      onOpen={openMovement}
      onEdit={openMovement}
      onDuplicate={async (t) => {
        if (t.transferId) {
          const tr = data.transferMap.get(t.transferId);
          if (tr?.settlementId) return toast.info('Las liquidaciones no se duplican: registra una nueva');
          await duplicateTransfer(t.transferId);
          toast.success('Duplicado');
        } else await duplicate('transactions', t.id);
      }}
      search={(t) => [t.title, t.description, t.notes, t.category, t.paymentMethod, accName(t.accountId)]}
      filters={[
        { key: 'type', label: 'Tipo', options: [...MOVEMENT_TYPES.map((m) => ({ value: m.value, label: m.label, color: m.color })), { value: 'shared', label: 'Compartidos', color: '#8298C5' }, { value: 'recurring', label: 'Recurrentes', color: '#E5A94D' }], get: (t) => [t.type, ...(t.shared ? ['shared'] : []), ...(t.recurrence || t.seriesId ? ['recurring'] : [])] },
        ...(!accountScope ? [{ key: 'account', label: 'Cuenta', options: [...data.accounts.map((a) => ({ value: a.id, label: a.name, color: a.color })), { value: '__none', label: 'Fuera de VITA' }], get: (t: Transaction) => t.accountId ?? '__none' }] : []),
        { key: 'category', label: 'Categoría', options: categories.map((c) => ({ value: c, label: c })), get: (t) => t.category },
        ...(people.length > 1 ? [{ key: 'person', label: 'Persona', options: people.map((p) => ({ value: p, label: name(p) })), get: (t: Transaction) => t.personId ?? 'me' }] : []),
      ]}
      sorts={[
        { key: 'date', label: 'Fecha (recientes)', fn: (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) },
        { key: 'dateAsc', label: 'Fecha (antiguos)', fn: (a, b) => a.date.localeCompare(b.date) },
        { key: 'amount', label: 'Importe', fn: (a, b) => b.amount - a.amount },
      ]}
      groupBy={(t) => capitalize(formatDate(t.date, 'relative') === 'Hoy' || formatDate(t.date, 'relative') === 'Ayer' ? formatDate(t.date, 'relative') : fmt(t.date, "EEEE d 'de' MMMM"))}
      bulkActions={() => []}
      renderRow={(t) => {
        const T = MOVEMENT_TYPE_BY_VALUE[t.type] ?? MOVEMENT_TYPE_BY_VALUE.expense;
        const acc = t.accountId ? data.accMap.get(t.accountId) : undefined;
        const signed = t.accountId ? signedAmount(t) : -t.amount;
        return (
          <RowContent
            leading={<IconTile icon={t.shared ? Users : T.icon} color={t.shared ? '#8298C5' : T.color} />}
            title={t.title}
            subtitle={describe(t)}
            meta={(t.recurrence || t.seriesId || t.tripId || t.vehicleId || t.petId || t.planId || t.maintenanceId || !['income', 'expense'].includes(t.type)) && (
              <>
                {!['income', 'expense'].includes(t.type) && <Badge color={T.color}>{T.label}</Badge>}
                {(t.recurrence || t.seriesId) && <Badge color="#E5A94D"><Repeat size={11} /> Recurrente</Badge>}
                {t.tripId && <Badge color="#5F95B5">Viaje</Badge>}
                {t.vehicleId && <Badge color="#6B7FA8">Vehículo</Badge>}
                {t.petId && <Badge color="#B5895F">Mascota</Badge>}
                {t.planId && <Badge color="#9A86C5">Plan</Badge>}
                {t.maintenanceId && <Badge color="#7D8A99">Hogar</Badge>}
              </>
            )}
            trailing={
              <div>
                <p className={cn('font-bold tabular', signed > 0 ? 'text-success' : 'text-ink')}>{signed > 0 ? '+' : '−'}{formatMoney(Math.abs(signed), acc?.currency)}</p>
                {t.shared && <p className="text-xs text-muted tabular">tu parte {formatMoney(myAmount(t))}</p>}
                {acc && !accountScope && <p className="flex items-center justify-end gap-1 text-[11px] text-muted"><span className="size-1.5 rounded-full" style={{ background: acc.color }} />{acc.name}</p>}
              </div>
            }
          />
        );
      }}
      empty={{ icon: Wallet, title: empty?.title ?? 'Sin movimientos', description: empty?.description ?? 'Registra gastos, ingresos, transferencias o aportaciones.', color: '#4F7063' }}
    />
  );
}
