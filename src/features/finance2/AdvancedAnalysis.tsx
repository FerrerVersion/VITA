import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, subMonths } from 'date-fns';
import { db } from '@/database/db';
import { BarsChart, ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { Field, Input } from '@/components/ui/Field';
import { byCategory, monthlySeries, type PeriodSummary } from '@/services/finance';
import { usePeople } from '@/services/people';
import { formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { Transaction } from '@/types/entities';
import type { FinanceData } from '@/features/finances/data';

/** Gasto fijo: recurrente, suscripción o cuota de préstamo. El resto se considera variable. */
export const isFixedExpense = (t: Transaction) => !!(t.seriesId || t.recurrence || t.subscriptionId || t.loanId);

export function AdvancedAnalysis({ data, txs, summ, full }: { data: FinanceData; txs: Transaction[]; summ: (t: Transaction[]) => PeriodSummary; full: boolean }) {
  const { name } = usePeople();
  const [from, setFrom] = useState(format(subMonths(new Date(), 11), 'yyyy-MM-01'));
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const snaps = useLiveQuery(() => db.wealthSnapshots.orderBy('date').toArray(), []) ?? [];
  const range = txs.filter((t) => t.date >= from && t.date <= to);
  const expenses = range.filter((t) => t.type === 'expense');
  const fixed = expenses.filter(isFixedExpense).reduce((a, t) => a + t.amount, 0);
  const variable = expenses.filter((t) => !isFixedExpense(t)).reduce((a, t) => a + t.amount, 0);
  const byHolder = Object.entries(expenses.reduce<Record<string, number>>((m, t) => ((m[name(t.personId ?? t.payerId ?? 'me')] = (m[name(t.personId ?? t.payerId ?? 'me')] ?? 0) + t.amount), m), {})).map(([n, value]) => ({ name: n, value }));
  const byAccount = Object.entries(expenses.reduce<Record<string, number>>((m, t) => {
    const k = t.accountId ? (data.accMap.get(t.accountId)?.name ?? 'Cuenta eliminada') : 'Fuera de VITA';
    m[k] = (m[k] ?? 0) + t.amount;
    return m;
  }, {})).map(([n, value]) => ({ name: n, value }));
  const months = Math.max(1, Math.round((new Date(to).getTime() - new Date(from).getTime()) / (30.44 * 86_400_000)) + 1);
  const series = monthlySeries(range, Math.min(36, months), new Date(to), summ);
  let acc = 0;
  const savings = series.map((m) => ((acc += m.balance), { label: m.label, ahorro: acc }));
  const sr = summ(range);
  const cats = byCategory(range, 'expense', full);
  const net = snaps.map((s) => ({ label: formatDate(s.date), neto: s.assets - s.liabilities }));

  return (
    <div className="space-y-4 lg:col-span-2">
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <h3 className="mr-auto font-bold">Rango personalizado</h3>
        <Field label="Desde"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10" /></Field>
        <Field label="Hasta"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10" /></Field>
        <p className="w-full text-sm text-muted">Ingresos {formatMoney(sr.income)} · Gastos {formatMoney(sr.expense)} · Balance {formatMoney(sr.balance)}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Gastos fijos y variables" empty={!fixed && !variable}><DonutChart money data={[{ name: 'Fijos (recurrentes, suscripciones, cuotas)', value: fixed }, { name: 'Variables', value: variable }].filter((d) => d.value)} /></ChartCard>
        <ChartCard title="Distribución de gastos" empty={!cats.length}><DonutChart money data={cats} /></ChartCard>
        <ChartCard title="Gastos por titular" empty={!byHolder.length}><DonutChart money data={byHolder} /></ChartCard>
        <ChartCard title="Gastos por cuenta" empty={!byAccount.length}><BarsChart money data={byAccount.map((d) => ({ label: d.name, gasto: d.value }))} bars={[{ key: 'gasto', name: 'Gasto', color: '#D08A5C' }]} /></ChartCard>
        <ChartCard title="Evolución del ahorro (acumulado)" empty={!savings.length}><TrendChart money data={savings} lines={[{ key: 'ahorro', name: 'Ahorro acumulado', color: '#36A269' }]} area /></ChartCard>
        <ChartCard title="Patrimonio neto" empty={net.length < 2}><TrendChart money data={net} lines={[{ key: 'neto', name: 'Neto', color: '#5E8C6A' }]} /></ChartCard>
      </div>
    </div>
  );
}
