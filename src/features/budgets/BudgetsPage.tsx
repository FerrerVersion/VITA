import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { subMonths, subWeeks, subYears } from 'date-fns';
import { ChartPie, History, Plus, TriangleAlert } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { Modal } from '@/components/ui/Modal';
import { BarsChart } from '@/components/ui/Charts';
import { EntityList } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { budgetDef } from './def';
import { budgetRange, budgetSpent } from '@/services/finance';
import { BUDGET_TYPES, optionLabel } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatMoney } from '@/utils/money';
import { formatDate, fmt } from '@/utils/dates';
import type { Budget, Transaction } from '@/types/entities';

function statusColor(pct: number, alert = 80) {
  return pct >= 100 ? 'var(--danger)' : pct >= alert ? 'var(--warning)' : 'var(--success)';
}

function history(b: Budget, txs: Transaction[]) {
  if (b.period === 'once') return [];
  return Array.from({ length: 6 }, (_, i) => {
    const ref = b.period === 'weekly' ? subWeeks(new Date(), 5 - i) : b.period === 'yearly' ? subYears(new Date(), 5 - i) : subMonths(new Date(), 5 - i);
    const r = budgetRange(b, ref);
    return { label: b.period === 'yearly' ? r.key : b.period === 'weekly' ? fmt(r.from, 'd MMM') : fmt(r.from, 'MMM'), spent: budgetSpent(b, txs, ref), limit: b.amount };
  });
}

export default function BudgetsPage() {
  const meta = MODULE_BY_KEY.budgets;
  const budgets = useLiveQuery(() => db.budgets.toArray(), []);
  const txs = useLiveQuery(() => db.transactions.where('type').equals('expense').toArray(), []) ?? [];
  const trips = useLiveQuery(() => db.trips.toArray(), []) ?? [];
  const [hist, setHist] = useState<Budget | null>(null);

  const totalLimit = (budgets ?? []).filter((b) => b.period === 'monthly').reduce((a, b) => a + b.amount, 0);
  const totalSpent = (budgets ?? []).filter((b) => b.period === 'monthly').reduce((a, b) => a + budgetSpent(b, txs), 0);

  const card = (b: Budget) => {
    const spent = budgetSpent(b, txs);
    const pct = b.amount ? (spent / b.amount) * 100 : 0;
    const r = budgetRange(b);
    const color = statusColor(pct, b.alertAt);
    return (
      <div className="p-4">
        <div className="flex items-start gap-3">
          <ProgressRing value={pct} size={58} color={color}>
            <span className="text-[13px]">{Math.round(pct)}%</span>
          </ProgressRing>
          <div className="min-w-0 flex-1 pr-8">
            <h3 className="truncate font-bold">{b.name}</h3>
            <p className="truncate text-xs text-muted">
              {optionLabel(BUDGET_TYPES, b.type)}
              {b.category ? ` · ${b.category}` : ''}
              {b.tripId ? ` · ${trips.find((t) => t.id === b.tripId)?.name ?? ''}` : ''}
            </p>
            <p className="text-xs text-muted">{b.period === 'once' ? `${formatDate(r.from)} – ${formatDate(r.to)}` : `Periodo: ${formatDate(r.from)} – ${formatDate(r.to)}`}</p>
          </div>
        </div>
        <ProgressBar value={pct} color={color} className="mt-4" showOver />
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-surface-2 p-2">
            <p className="text-[11px] text-muted">Gastado</p>
            <p className="text-sm font-bold tabular">{formatMoney(spent)}</p>
          </div>
          <div className="rounded-xl bg-surface-2 p-2">
            <p className="text-[11px] text-muted">Disponible</p>
            <p className="text-sm font-bold tabular">{formatMoney(b.amount)}</p>
          </div>
          <div className="rounded-xl bg-surface-2 p-2">
            <p className="text-[11px] text-muted">Restante</p>
            <p className={`text-sm font-bold tabular ${spent > b.amount ? 'text-danger' : ''}`}>{formatMoney(b.amount - spent)}</p>
          </div>
        </div>
        {pct >= (b.alertAt ?? 80) && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold" style={{ color }}>
            <TriangleAlert size={14} /> {pct >= 100 ? 'Has superado este presupuesto' : `Has usado más del ${b.alertAt ?? 80} %`}
          </p>
        )}
      </div>
    );
  };

  return (
    <Page wide>
      <PageHeader title="Presupuestos" subtitle="Límites de gasto conectados con tus movimientos" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(budgetDef)}>Nuevo presupuesto</Button>} />
      {totalLimit > 0 && (
        <div className="card mb-5 p-4">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs font-semibold text-muted">Presupuestos mensuales · {fmt(new Date(), 'MMMM')}</p>
              <p className="text-2xl font-bold tabular">{formatMoney(totalSpent)} <span className="text-base font-semibold text-muted">de {formatMoney(totalLimit)}</span></p>
            </div>
            <Badge color={statusColor((totalSpent / totalLimit) * 100)}>{Math.round((totalSpent / totalLimit) * 100)}% usado</Badge>
          </div>
          <ProgressBar value={(totalSpent / totalLimit) * 100} color={statusColor((totalSpent / totalLimit) * 100)} className="mt-3" showOver />
        </div>
      )}
      <EntityList<Budget>
        def={budgetDef}
        items={budgets}
        viewKey="budgets"
        defaultView="grid"
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        search={(b) => [b.name, b.category, b.notes]}
        filters={[{ key: 'type', label: 'Tipo', options: BUDGET_TYPES, get: (b) => b.type }]}
        sorts={[
          { key: 'usage', label: 'Más usados', fn: (a, b) => budgetSpent(b, txs) / (b.amount || 1) - budgetSpent(a, txs) / (a.amount || 1) },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
          { key: 'amount', label: 'Importe', fn: (a, b) => b.amount - a.amount },
        ]}
        extraActions={(b) => [{ label: 'Historial y comparativa', icon: History, onSelect: () => setHist(b) }]}
        renderCard={card}
        renderRow={(b) => <div className="flex-1">{card(b)}</div>}
        empty={{ icon: ChartPie, title: 'Crea tu primer presupuesto', description: 'Mensual, por categoría, para un viaje o actividades. VITA te avisará al acercarte al límite.', color: meta.color }}
      />
      <Modal open={!!hist} onClose={() => setHist(null)} title={hist ? `Historial · ${hist.name}` : ''} size="lg">
        {hist &&
          (hist.period === 'once' ? (
            <p className="py-6 text-center text-sm text-muted">Este presupuesto es de un periodo concreto: no tiene historial por periodos.</p>
          ) : (
            <>
              <BarsChart money data={history(hist, txs)} bars={[{ key: 'spent', name: 'Gastado', color: '#8298C5' }, { key: 'limit', name: 'Límite', color: '#cfd6cd' }]} />
              <table className="mt-4 w-full text-sm">
                <tbody>
                  {history(hist, txs).reverse().map((h) => (
                    <tr key={h.label} className="border-b border-line last:border-0">
                      <td className="py-2 capitalize">{h.label}</td>
                      <td className="py-2 text-right tabular">{formatMoney(h.spent)}</td>
                      <td className="py-2 text-right text-xs text-muted tabular">{Math.round((h.spent / (h.limit || 1)) * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ))}
      </Modal>
    </Page>
  );
}

