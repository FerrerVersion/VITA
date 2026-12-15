import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, format, subMonths, endOfMonth } from 'date-fns';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, HandCoins, Plus, Repeat, Users, Wallet, Receipt, Scale } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Segmented, Select } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Avatar } from '@/components/ui/Media';
import { BarsChart, ChartCard, DonutChart } from '@/components/ui/Charts';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo } from '@/components/shared/actions';
import { useContacts } from '@/components/shared/Pickers';
import { expenseDef, incomeDef, settlementDef } from './def';
import { SharedExpenseForm } from './SharedExpenseForm';
import { byCategory, ME, monthlySeries, myAmount, sharedBalances, summarize } from '@/services/finance';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import type { Transaction } from '@/types/entities';

type Tab = 'movements' | 'shared' | 'analysis';

function delta(cur: number, prev: number) {
  if (!prev) return null;
  return Math.round(((cur - prev) / Math.abs(prev)) * 100);
}

export default function FinancesPage() {
  const meta = MODULE_BY_KEY.finances;
  const [month, setMonth] = useState(new Date());
  const [allTime, setAllTime] = useState(false);
  const [tab, setTab] = useState<Tab>('movements');
  const [sharedOpen, setSharedOpen] = useState<Partial<Transaction> | null>(null);
  const txs = useLiveQuery(() => db.transactions.toArray(), []);
  const settlements = useLiveQuery(() => db.settlements.orderBy('date').reverse().toArray(), []) ?? [];
  const contacts = useContacts();

  const key = format(month, 'yyyy-MM');
  const prevKey = format(subMonths(month, 1), 'yyyy-MM');
  const monthTx = useMemo(() => txs?.filter((t) => t.date.startsWith(key)), [txs, key]);
  const s = summarize(monthTx ?? []);
  const p = summarize((txs ?? []).filter((t) => t.date.startsWith(prevKey)));
  const series = monthlySeries(txs ?? [], 6, month);
  const cats = byCategory(monthTx ?? []);
  const balances = sharedBalances(txs ?? [], settlements);
  const name = (id?: string) => (id === ME ? 'Yo' : (contacts.find((c) => c.id === id)?.name ?? 'Alguien'));
  const allCategories = [...new Set((txs ?? []).map((t) => t.category))];

  const open = (t: Transaction) => (t.shared ? setSharedOpen(t) : openForm(t.type === 'income' ? incomeDef : expenseDef, t));
  const hasData = (txs?.length ?? 0) > 0;

  return (
    <Page wide>
      <PageHeader
        title="Gastos e ingresos"
        subtitle="Ingresos, gastos y gastos compartidos, al día"
        icon={meta.icon}
        color={meta.color}
        actions={
          <>
            <Button variant="secondary" icon={Users} onClick={() => setSharedOpen({})} className="hidden md:inline-flex">Compartido</Button>
            <Button variant="secondary" icon={ArrowDownLeft} onClick={() => openForm(incomeDef)}>Ingreso</Button>
            <Button variant="primary" icon={Plus} onClick={() => openForm(expenseDef)}>Gasto</Button>
          </>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={ChevronLeft} label="Mes anterior" onClick={() => setMonth((m) => subMonths(m, 1))} />
        <h2 className="min-w-[150px] text-center text-lg font-bold">{capitalize(fmt(month, 'MMMM yyyy'))}</h2>
        <IconButton icon={ChevronRight} label="Mes siguiente" onClick={() => setMonth((m) => addMonths(m, 1))} />
        {key !== format(new Date(), 'yyyy-MM') && <Button size="sm" variant="ghost" onClick={() => setMonth(new Date())}>Este mes</Button>}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ingresos" icon={ArrowDownLeft} color="var(--success)" value={formatMoney(s.income)} hint={delta(s.income, p.income) !== null ? `${delta(s.income, p.income)! >= 0 ? '+' : ''}${delta(s.income, p.income)}% vs mes anterior` : undefined} />
        <Stat label="Gastos" icon={ArrowUpRight} color="var(--danger)" value={formatMoney(s.expense)} hint={delta(s.expense, p.expense) !== null ? `${delta(s.expense, p.expense)! >= 0 ? '+' : ''}${delta(s.expense, p.expense)}% vs mes anterior` : undefined} />
        <Stat label="Balance" icon={Scale} color="var(--sky)" value={<span className={s.balance < 0 ? 'text-danger' : ''}>{formatMoney(s.balance)}</span>} hint={`Mes anterior: ${formatMoney(p.balance)}`} />
        <Stat label="Ahorro" icon={Wallet} color="var(--accent)" value={`${s.savingsRate}%`} hint={s.income ? 'de los ingresos del mes' : 'Sin ingresos este mes'} />
      </div>

      <Segmented<Tab> value={tab} onChange={setTab} className="mb-4" options={[{ value: 'movements', label: 'Movimientos' }, { value: 'shared', label: 'Compartidos' }, { value: 'analysis', label: 'Análisis' }]} />

      {tab === 'movements' && (
        <>
          <div className="mb-3 flex justify-end">
            <Button size="sm" variant={allTime ? 'soft' : 'ghost'} onClick={() => setAllTime((a) => !a)}>
              {allTime ? 'Mostrando todo el historial' : 'Ver todo el historial'}
            </Button>
          </div>
          <EntityList<Transaction>
            def={expenseDef}
            items={allTime ? txs : monthTx}
            onOpen={open}
            search={(t) => [t.title, t.description, t.notes, t.category, t.paymentMethod]}
            filters={[
              { key: 'type', label: 'Tipo', options: [{ value: 'expense', label: 'Gastos', color: '#D65C5C' }, { value: 'income', label: 'Ingresos', color: '#36A269' }, { value: 'shared', label: 'Compartidos', color: '#8298C5' }, { value: 'recurring', label: 'Recurrentes', color: '#E5A94D' }], get: (t) => [t.type, ...(t.shared ? ['shared'] : []), ...(t.recurrence || t.seriesId ? ['recurring'] : [])] },
              { key: 'category', label: 'Categoría', options: allCategories.map((c) => ({ value: c, label: c })), get: (t) => t.category },
            ]}
            sorts={[
              { key: 'date', label: 'Fecha (recientes)', fn: (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) },
              { key: 'dateAsc', label: 'Fecha (antiguos)', fn: (a, b) => a.date.localeCompare(b.date) },
              { key: 'amount', label: 'Importe', fn: (a, b) => b.amount - a.amount },
            ]}
            groupBy={(t) => capitalize(formatDate(t.date, 'relative') === 'Hoy' || formatDate(t.date, 'relative') === 'Ayer' ? formatDate(t.date, 'relative') : fmt(t.date, "EEEE d 'de' MMMM"))}
            bulkActions={() => []}
            renderRow={(t) => (
              <RowContent
                leading={<IconTile icon={t.type === 'income' ? ArrowDownLeft : t.shared ? Users : Receipt} color={t.type === 'income' ? '#36A269' : t.shared ? '#8298C5' : '#D65C5C'} />}
                title={t.title}
                subtitle={`${t.category}${t.paymentMethod ? ` · ${t.paymentMethod}` : ''}${t.shared ? ` · pagó ${name(t.payerId)}` : ''}`}
                meta={(t.recurrence || t.seriesId || t.tripId || t.vehicleId || t.petId || t.planId) && (
                  <>
                    {(t.recurrence || t.seriesId) && <Badge color="#E5A94D"><Repeat size={11} /> Recurrente</Badge>}
                    {t.tripId && <Badge color="#5F95B5">Viaje</Badge>}
                    {t.vehicleId && <Badge color="#6B7FA8">Vehículo</Badge>}
                    {t.petId && <Badge color="#B5895F">Mascota</Badge>}
                    {t.planId && <Badge color="#9A86C5">Plan</Badge>}
                  </>
                )}
                trailing={
                  <div>
                    <p className={cn('font-bold tabular', t.type === 'income' ? 'text-success' : 'text-ink')}>{t.type === 'income' ? '+' : '−'}{formatMoney(t.amount)}</p>
                    {t.shared && <p className="text-xs text-muted tabular">tu parte {formatMoney(myAmount(t))}</p>}
                  </div>
                }
              />
            )}
            empty={{ icon: Wallet, title: allTime ? 'Sin movimientos' : 'Sin movimientos este mes', description: 'Registra gastos e ingresos, también recurrentes o compartidos.', color: meta.color }}
          />
        </>
      )}

      {tab === 'shared' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold">Saldos pendientes</h3>
              <Button size="sm" variant="soft" icon={HandCoins} onClick={() => openForm(settlementDef)}>Registrar pago</Button>
            </div>
            {[...balances.entries()].filter(([, v]) => v !== 0).length === 0 ? (
              <EmptyState compact icon={Scale} title="Todo en orden" description="No hay cantidades pendientes con nadie." />
            ) : (
              <ul className="space-y-2">
                {[...balances.entries()].filter(([, v]) => v !== 0).map(([id, v]) => {
                  const c = contacts.find((x) => x.id === id);
                  return (
                    <li key={id} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
                      <Avatar photoId={c?.photoIds?.[0]} name={c?.name} color={c?.color} size={38} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{c?.name ?? 'Contacto eliminado'}</p>
                        <p className={cn('text-sm font-semibold', v > 0 ? 'text-success' : 'text-danger')}>{v > 0 ? `Te debe ${formatMoney(v)}` : `Le debes ${formatMoney(-v)}`}</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => openForm(settlementDef, v > 0 ? { fromId: id, toId: ME, amount: v } : { fromId: ME, toId: id, amount: -v }, undefined, 'Liquidar saldo')}>
                        Liquidar
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold">Gastos compartidos</h3>
              <Button size="sm" variant="primary" icon={Plus} onClick={() => setSharedOpen({})}>Nuevo</Button>
            </div>
            {(txs ?? []).filter((t) => t.shared).length === 0 ? (
              <EmptyState compact icon={Users} title="Sin gastos compartidos" description="Divide gastos al 50 %, por porcentajes o por cantidades." />
            ) : (
              <ul className="divide-y divide-line">
                {(txs ?? []).filter((t) => t.shared).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => setSharedOpen(t)} className="flex w-full items-center gap-3 py-2.5 text-left">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{t.title}</p>
                        <p className="text-xs text-muted">{formatDate(t.date)} · pagó {name(t.payerId)} · {t.splits?.length} personas</p>
                      </div>
                      <span className="font-bold tabular">{formatMoney(t.amount)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {settlements.length > 0 && (
              <>
                <h4 className="mt-5 mb-2 text-xs font-bold tracking-wider text-muted uppercase">Devoluciones y liquidaciones</h4>
                <ul className="divide-y divide-line">
                  {settlements.slice(0, 20).map((st) => (
                    <li key={st.id} className="flex items-center gap-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">{name(st.fromId)} → {name(st.toId)} · {formatDate(st.date)}</span>
                      <span className="font-semibold tabular">{formatMoney(st.amount)}</span>
                      <button type="button" className="text-xs font-semibold text-danger" onClick={() => deleteWithUndo('settlements', [st.id], { label: 'esta liquidación' })}>Eliminar</button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'analysis' && <Analysis txs={txs ?? []} month={month} series={series} cats={cats} hasData={hasData} />}

      <SharedExpenseForm open={!!sharedOpen} initial={sharedOpen ?? undefined} onClose={() => setSharedOpen(null)} />
    </Page>
  );
}

function Analysis({ txs, month, series, cats, hasData }: { txs: Transaction[]; month: Date; series: ReturnType<typeof monthlySeries>; cats: { name: string; value: number }[]; hasData: boolean }) {
  const months = [...new Set(txs.map((t) => t.date.slice(0, 7)))].sort().reverse();
  const [a, setA] = useState(format(month, 'yyyy-MM'));
  const [b, setB] = useState(format(subMonths(month, 1), 'yyyy-MM'));
  const ca = byCategory(txs.filter((t) => t.date.startsWith(a)));
  const cb = byCategory(txs.filter((t) => t.date.startsWith(b)));
  const names = [...new Set([...ca.map((c) => c.name), ...cb.map((c) => c.name)])];
  const compare = names.map((n) => ({ label: n, a: ca.find((c) => c.name === n)?.value ?? 0, b: cb.find((c) => c.name === n)?.value ?? 0 }));
  const year = month.getFullYear();
  const annual = [year - 2, year - 1, year].map((y) => ({ label: String(y), ...summarize(txs.filter((t) => t.date.startsWith(String(y)))) }));
  const label = (k: string) => capitalize(fmt(`${k}-01`, 'MMM yyyy'));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="Evolución mensual" empty={!hasData}>
        <BarsChart money data={series} bars={[{ key: 'income', name: 'Ingresos', color: '#36A269' }, { key: 'expense', name: 'Gastos', color: '#D65C5C' }]} />
      </ChartCard>
      <ChartCard title={`Gastos por categoría · ${capitalize(fmt(month, 'MMMM'))}`} empty={!cats.length}>
        <DonutChart money data={cats} />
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
                const sm = summarize(txs.filter((t) => t.date >= `${m}-01` && t.date <= format(endOfMonth(new Date(`${m}-01T00:00:00`)), 'yyyy-MM-dd')));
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
  );
}
