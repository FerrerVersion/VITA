import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, format, parseISO } from 'date-fns';
import { AlertTriangle, BookCheck, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Stat } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Field';
import { ChartCard, DonutChart } from '@/components/ui/Charts';
import { toast } from '@/components/ui/Toast';
import { computeMonth, monthFingerprint, saveMonthlyClose, type MonthResult } from '@/services/finance2/closes';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
/** Lista vacía estable (evita recalcular memos en cada render). */
const NONE: never[] = [];

const diff = (a: number, b?: number) => (b === undefined ? '' : `${a - b >= 0 ? '+' : ''}${formatMoney(a - b)} vs. mes anterior`);

export default function MonthlyClosePage() {
  const meta = MODULE_BY_KEY.monthlyClose;
  const [month, setMonth] = useState(() => format(addMonths(new Date(), -1), 'yyyy-MM'));
  const txs = useLiveQuery(() => db.transactions.toArray(), []);
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? NONE;
  const budgets = useLiveQuery(() => db.budgets.toArray(), []) ?? NONE;
  const closes = useLiveQuery(() => db.monthlyCloses.orderBy('month').reverse().toArray(), []) ?? [];
  const live: MonthResult | null = useMemo(() => (txs ? computeMonth(month, txs, accounts, budgets) : null), [txs, accounts, budgets, month]);
  const saved = closes.find((c) => c.month === month);
  const outdated = !!saved && !!txs && saved.fingerprint !== monthFingerprint(month, txs);
  const r = live;

  return (
    <Page wide>
      <PageHeader title="Cierres mensuales" subtitle="El resultado económico de cada mes" icon={meta.icon} color={meta.color} back="/economia" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <IconButton icon={ChevronLeft} label="Mes anterior" onClick={() => setMonth(format(addMonths(parseISO(`${month}-01`), -1), 'yyyy-MM'))} />
          <h2 className="min-w-40 text-center text-lg font-bold">{capitalize(fmt(`${month}-01`, 'MMMM yyyy'))}</h2>
          <IconButton icon={ChevronRight} label="Mes siguiente" onClick={() => setMonth(format(addMonths(parseISO(`${month}-01`), 1), 'yyyy-MM'))} />
        </div>
        <div className="flex items-center gap-2">
          {saved && !outdated && <Badge color="#36A269">Cerrado el {formatDate(saved.updatedAt.slice(0, 10))}</Badge>}
          <Button variant={saved ? 'secondary' : 'primary'} icon={saved ? RefreshCw : BookCheck} onClick={async () => { await saveMonthlyClose(month); toast.success('Cierre guardado'); }}>{saved ? 'Actualizar cierre' : 'Generar cierre'}</Button>
        </div>
      </div>
      {outdated && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-[color-mix(in_oklab,var(--warning)_18%,var(--surface))] px-3 py-2 text-sm">
          <AlertTriangle size={16} /> Algún movimiento de este mes ha cambiado desde el cierre. Las cifras de abajo ya están recalculadas; pulsa «Actualizar cierre» para guardarlas.
        </div>
      )}
      {r && (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Saldo inicial" value={formatMoney(r.opening)} />
            <Stat label="Saldo final" value={formatMoney(r.closing)} hint={`${r.variation >= 0 ? '+' : ''}${formatMoney(r.variation)}`} />
            <Stat label="Ingresos" value={formatMoney(r.income)} hint={diff(r.income, r.prev?.income)} color="#36A269" />
            <Stat label="Gastos" value={formatMoney(r.expenses)} hint={diff(r.expenses, r.prev?.expenses)} color="#D65C5C" />
            <Stat label="Ahorro" value={formatMoney(r.savings)} hint={`${r.savingsRate} % de los ingresos`} color={meta.color} />
            <Stat label="Transferencias internas" value={formatMoney(r.internal)} hint="no cuentan como gasto" />
            <Stat label="Presupuestos cumplidos" value={r.budgetsOk.length} />
            <Stat label="Presupuestos superados" value={r.budgetsOver.length} color={r.budgetsOver.length ? '#D65C5C' : undefined} />
          </section>
          <section className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Categorías con más gasto" empty={!r.topCategories.length}><DonutChart data={r.topCategories} money /></ChartCard>
            <section className="card p-4">
              <h3 className="mb-2 font-bold">Presupuestos</h3>
              {![...r.budgetsOk, ...r.budgetsOver].length ? <p className="text-sm text-muted">Sin presupuestos mensuales.</p> : (
                <ul className="divide-y divide-line text-sm">
                  {[...r.budgetsOver, ...r.budgetsOk].map((b) => (
                    <li key={b.name} className="flex justify-between py-2">
                      <span>{b.name}</span>
                      <span className={cn('tabular', b.spent > b.limit && 'font-bold text-danger')}>{formatMoney(b.spent)} / {formatMoney(b.limit)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </section>
        </>
      )}
      {!!closes.length && (
        <section className="mt-6">
          <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">Cierres guardados</h2>
          <div className="flex flex-wrap gap-2">
            {closes.map((c) => (
              <button key={c.id} type="button" onClick={() => setMonth(c.month)} className={cn('rounded-xl border border-line px-3 py-2 text-sm font-semibold hover:bg-surface-2', c.month === month && 'bg-accent-soft')}>
                {capitalize(fmt(`${c.month}-01`, 'MMM yyyy'))}
              </button>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
