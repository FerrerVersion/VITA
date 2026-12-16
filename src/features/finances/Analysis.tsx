import { useMemo, useState } from 'react';
import { format, subMonths } from 'date-fns';
import { BarsChart, ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { Chip, Segmented, Select } from '@/components/ui/Field';
import { personalScope, type FinanceData } from './data';
import { balanceSeries, contributionsByPerson } from '@/services/accounts';
import { byCategory, monthlySeries, summarize, summarizeAccounts, type PeriodSummary } from '@/services/finance';
import { usePeople } from '@/services/people';
import { capitalize, fmt } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import type { Account, Transaction } from '@/types/entities';
import { AdvancedAnalysis } from '@/features/finance2/AdvancedAnalysis';

type Scope = 'all' | 'personal' | 'shared' | 'pick';
const PALETTE = ['#4F7063', '#8298C5', '#E09BA8', '#D08A5C', '#9A86C5', '#5F95B5', '#C9A15A', '#6E9E7A'];

/**
 * Análisis económico. «Todas» usa tu parte de cada gasto compartido (visión personal);
 * el resto de ámbitos analiza las cuentas elegidas con sus importes completos.
 */
export function Analysis({ data, fixedAccounts }: { data: FinanceData; fixedAccounts?: Account[] }) {
  const { name } = usePeople();
  const [scope, setScope] = useState<Scope>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const ref = new Date();
  const active = data.accounts.filter((a) => !a.archived || picked.includes(a.id));

  const accounts = useMemo(() => {
    if (fixedAccounts) return fixedAccounts;
    if (scope === 'personal') return data.accounts.filter((a) => a.holders.length <= 1);
    if (scope === 'shared') return data.accounts.filter((a) => a.holders.length > 1);
    if (scope === 'pick') return data.accounts.filter((a) => picked.includes(a.id));
    return data.accounts.filter((a) => a.includeInTotal);
  }, [data.accounts, scope, picked, fixedAccounts]);

  const personal = scope === 'all' && !fixedAccounts;
  const ids = new Set(accounts.map((a) => a.id));
  const txs: Transaction[] = personal ? personalScope(data) : data.txs.filter((t) => t.accountId && ids.has(t.accountId));
  const summ: (t: Transaction[]) => PeriodSummary = personal ? summarize : summarizeAccounts;
  const full = !personal;

  const series = monthlySeries(txs, 12, ref, summ).map((m) => ({ ...m, saving: Math.max(0, m.balance) }));
  const balance = balanceSeries(accounts, data.txs, 12, ref);
  const months = [...new Set(txs.map((t) => t.date.slice(0, 7)))].sort().reverse();
  const [a, setA] = useState(format(ref, 'yyyy-MM'));
  const [b, setB] = useState(format(subMonths(ref, 1), 'yyyy-MM'));
  const thisMonth = format(ref, 'yyyy-MM');
  const cats = byCategory(txs.filter((t) => t.date.startsWith(thisMonth)), 'expense', full);
  const catsYear = byCategory(txs.filter((t) => t.date.startsWith(String(ref.getFullYear()))), 'expense', full);
  const incomeCats = byCategory(txs.filter((t) => t.date.startsWith(String(ref.getFullYear()))), 'income', full);
  const ca = byCategory(txs.filter((t) => t.date.startsWith(a)), 'expense', full);
  const cb = byCategory(txs.filter((t) => t.date.startsWith(b)), 'expense', full);
  const compare = [...new Set([...ca.map((c) => c.name), ...cb.map((c) => c.name)])].map((n) => ({ label: n, a: ca.find((c) => c.name === n)?.value ?? 0, b: cb.find((c) => c.name === n)?.value ?? 0 }));
  const year = ref.getFullYear();
  const annual = [year - 2, year - 1, year].map((y) => ({ label: String(y), ...summ(txs.filter((t) => t.date.startsWith(String(y)))) }));
  const label = (k: string) => capitalize(fmt(`${k}-01`, 'MMM yyyy'));

  // Aportaciones por titular en las cuentas compartidas del ámbito.
  const contrib = new Map<string, number>();
  for (const acc of accounts.filter((x) => x.holders.length > 1)) for (const p of contributionsByPerson(acc, data.txs).people) contrib.set(p.personId, (contrib.get(p.personId) ?? 0) + p.contributed);
  const contribData = [...contrib].filter(([, v]) => v > 0).map(([id, value]) => ({ name: name(id), value }));
  // Saldo por cuenta (barras)
  const perAccount = accounts.filter((x) => !x.archived).map((x) => ({ label: x.name, saldo: data.balances.get(x.id) ?? 0 }));
  const hasData = txs.length > 0;

  return (
    <div className="space-y-4">
      {!fixedAccounts && (
        <div className="card space-y-3 p-3">
          <Segmented<Scope> value={scope} onChange={setScope} size="sm" layoutId="analysis-scope" options={[{ value: 'all', label: 'Todas' }, { value: 'personal', label: 'Personales' }, { value: 'shared', label: 'Compartidas' }, { value: 'pick', label: 'Elegir cuentas' }]} />
          {scope === 'pick' && (
            <div className="flex flex-wrap gap-2">
              {active.map((acc) => (
                <Chip key={acc.id} active={picked.includes(acc.id)} color={acc.color} onClick={() => setPicked((p) => (p.includes(acc.id) ? p.filter((x) => x !== acc.id) : [...p, acc.id]))}>{acc.name}</Chip>
              ))}
            </div>
          )}
          <p className="text-xs text-muted">
            {personal ? 'Visión personal: cuentas incluidas en el balance general; en los gastos compartidos cuenta solo tu parte.' : `${accounts.length} ${accounts.length === 1 ? 'cuenta' : 'cuentas'} · importes completos de cada cuenta. Las transferencias no cuentan como ingreso ni gasto.`}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Evolución del saldo" empty={!accounts.length}>
          <TrendChart money area data={balance} lines={[{ key: 'balance', name: 'Saldo', color: '#4F7063' }]} />
        </ChartCard>
        <ChartCard title="Ingresos y gastos" empty={!hasData}>
          <BarsChart money data={series} bars={[{ key: 'income', name: 'Ingresos', color: '#36A269' }, { key: 'expense', name: 'Gastos', color: '#D65C5C' }]} />
        </ChartCard>
        <ChartCard title="Balance y ahorro mensual" empty={!hasData}>
          <TrendChart money data={series} lines={[{ key: 'balance', name: 'Balance', color: '#8298C5' }, { key: 'saving', name: 'Ahorro', color: '#4F7063' }]} />
        </ChartCard>
        <ChartCard title={`Gastos por categoría · ${capitalize(fmt(ref, 'MMMM'))}`} empty={!cats.length}>
          <DonutChart money data={cats} />
        </ChartCard>
        <ChartCard title={`Gastos por categoría · ${year}`} empty={!catsYear.length}>
          <DonutChart money data={catsYear} />
        </ChartCard>
        <ChartCard title={`Ingresos por categoría · ${year}`} empty={!incomeCats.length}>
          <DonutChart money data={incomeCats} />
        </ChartCard>
        <ChartCard
          title="Comparar meses"
          empty={months.length < 1}
          action={
            <div className="flex gap-1.5">
              <Select aria-label="Mes A" value={a} onChange={(e) => setA(e.target.value)} options={months.map((m) => ({ value: m, label: label(m) }))} className="h-8 w-auto text-xs" />
              <Select aria-label="Mes B" value={b} onChange={(e) => setB(e.target.value)} options={months.map((m) => ({ value: m, label: label(m) }))} className="h-8 w-auto text-xs" />
            </div>
          }
        >
          <BarsChart money data={compare} bars={[{ key: 'a', name: label(a), color: '#78998C' }, { key: 'b', name: label(b), color: '#8298C5' }]} />
        </ChartCard>
        <ChartCard title="Comparación anual" empty={!hasData}>
          <BarsChart money data={annual} bars={[{ key: 'income', name: 'Ingresos', color: '#36A269' }, { key: 'expense', name: 'Gastos', color: '#D65C5C' }, { key: 'balance', name: 'Balance', color: '#8298C5' }]} />
        </ChartCard>
        {!fixedAccounts && perAccount.length > 1 && (
          <ChartCard title="Saldo por cuenta">
            <BarsChart money data={perAccount} bars={[{ key: 'saldo', name: 'Saldo', color: PALETTE[1] }]} />
          </ChartCard>
        )}
        {contribData.length > 0 && (
          <ChartCard title="Aportaciones por titular">
            <DonutChart money data={contribData} />
          </ChartCard>
        )}
        {!fixedAccounts && <AdvancedAnalysis data={data} txs={txs} summ={summ} full={full} />}
        <div className="card p-4 lg:col-span-2">
          <h3 className="mb-2 text-sm font-bold">Historial de balances</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 font-semibold">Mes</th>
                  <th className="py-2 text-right font-semibold">Ingresos</th>
                  <th className="py-2 text-right font-semibold">Gastos</th>
                  <th className="py-2 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody>
                {months.slice(0, 24).map((m) => {
                  const sm = summ(txs.filter((t) => t.date.startsWith(m)));
                  return (
                    <tr key={m} className="border-b border-line last:border-0">
                      <td className="py-2 font-medium">{label(m)}</td>
                      <td className="py-2 text-right text-success tabular">{formatMoney(sm.income)}</td>
                      <td className="py-2 text-right tabular">{formatMoney(sm.expense)}</td>
                      <td className={cn('py-2 text-right font-bold tabular', sm.balance < 0 && 'text-danger')}>{formatMoney(sm.balance)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!months.length && <p className="py-6 text-center text-sm text-muted">Sin movimientos registrados.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
