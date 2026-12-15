import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, differenceInCalendarDays, eachDayOfInterval, eachMonthOfInterval, eachWeekOfInterval, endOfMonth, endOfQuarter, endOfWeek, endOfYear, startOfMonth, startOfQuarter, startOfWeek, startOfYear, subDays } from 'date-fns';
import { CircleCheck, ShoppingBasket, Wallet, Plane, Sparkles, Images, UtensilsCrossed, PawPrint, Car, StickyNote } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Field, Input, Segmented } from '@/components/ui/Field';
import { Stat, SectionTitle } from '@/components/ui/Card';
import { BarsChart, ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { EmptyState } from '@/components/ui/EmptyState';
import { MODULE_BY_KEY } from '@/constants/modules';
import { usePrefs } from '@/hooks/usePrefs';
import { byCategory, myAmount, summarize } from '@/services/finance';
import { fmt, toISODate, parseDate, capitalize } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { MEAL_SLOTS } from '@/constants/options';

type Period = 'week' | 'month' | 'quarter' | 'year' | 'custom';

/** Agrupa fechas ISO en cubos (día, semana o mes) según la longitud del periodo. */
function buckets(from: Date, to: Date, weekStartsOn: 0 | 1) {
  const days = differenceInCalendarDays(to, from) + 1;
  if (days <= 31) return eachDayOfInterval({ start: from, end: to }).map((d) => ({ key: toISODate(d), end: toISODate(d), label: fmt(d, days <= 7 ? 'EEE' : 'd') }));
  if (days <= 120) return eachWeekOfInterval({ start: from, end: to }, { weekStartsOn }).map((d) => ({ key: toISODate(d), end: toISODate(addDays(d, 6)), label: fmt(d, 'd MMM') }));
  return eachMonthOfInterval({ start: from, end: to }).map((d) => ({ key: toISODate(d), end: toISODate(endOfMonth(d)), label: fmt(d, 'MMM yy') }));
}

export default function StatisticsPage() {
  const meta = MODULE_BY_KEY.statistics;
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const [period, setPeriod] = useState<Period>('month');
  const [custom, setCustom] = useState({ from: toISODate(subDays(new Date(), 30)), to: toISODate(new Date()) });

  const { from, to } = useMemo(() => {
    const now = new Date();
    switch (period) {
      case 'week': return { from: startOfWeek(now, { weekStartsOn }), to: endOfWeek(now, { weekStartsOn }) };
      case 'month': return { from: startOfMonth(now), to: endOfMonth(now) };
      case 'quarter': return { from: startOfQuarter(now), to: endOfQuarter(now) };
      case 'year': return { from: startOfYear(now), to: endOfYear(now) };
      default: {
        const a = parseDate(custom.from) ?? subDays(now, 30);
        const b = parseDate(custom.to) ?? now;
        return a <= b ? { from: a, to: b } : { from: b, to: a };
      }
    }
  }, [period, custom, weekStartsOn]);
  const F = toISODate(from);
  const T = toISODate(to);
  const inP = (iso?: string) => !!iso && iso.slice(0, 10) >= F && iso.slice(0, 10) <= T;

  const data = useLiveQuery(async () => {
    const [tasks, items, txs, plans, memories, meals, recipes, trips, petLogs, vehicleRecords, notes] = await Promise.all([
      db.tasks.toArray(), db.shoppingItems.where('bought').equals(1).toArray(), db.transactions.where('date').between(F, T, true, true).toArray(),
      db.plans.toArray(), db.memories.where('date').between(F, T, true, true).toArray(), db.meals.where('date').between(F, T, true, true).toArray(),
      db.recipes.toArray(), db.trips.toArray(), db.petLogs.where('date').between(F, T, true, true).toArray(), db.vehicleRecords.where('date').between(F, T, true, true).toArray(), db.notes.toArray(),
    ]);
    return { tasks, items, txs, plans, memories, meals, recipes, trips, petLogs, vehicleRecords, notes };
  }, [F, T]);

  const b = useMemo(() => buckets(from, to, weekStartsOn), [from, to, weekStartsOn]);

  if (!data) return <Page><div className="h-60" /></Page>;

  const tasksDone = data.tasks.filter((t) => t.status === 'completed' && inP(t.completedAt));
  const tasksCreated = data.tasks.filter((t) => inP(t.createdAt));
  const tasksDue = data.tasks.filter((t) => inP(t.dueDate) && t.status !== 'archived');
  const dueDone = tasksDue.filter((t) => t.status === 'completed').length;
  const completion = tasksDue.length ? Math.round((dueDone / tasksDue.length) * 100) : null;
  const taskSeries = b.map((x) => ({ label: x.label, hechas: tasksDone.filter((t) => t.completedAt!.slice(0, 10) >= x.key && t.completedAt!.slice(0, 10) <= x.end).length, creadas: tasksCreated.filter((t) => t.createdAt.slice(0, 10) >= x.key && t.createdAt.slice(0, 10) <= x.end).length }));
  const taskByCat = Object.entries(tasksDone.reduce<Record<string, number>>((a, t) => ({ ...a, [t.category || 'Sin categoría']: (a[t.category || 'Sin categoría'] ?? 0) + 1 }), {})).map(([name, value]) => ({ name, value }));

  const fin = summarize(data.txs);
  const finSeries = b.map((x) => {
    const s = summarize(data.txs.filter((t) => t.date >= x.key && t.date <= x.end));
    return { label: x.label, income: s.income, expense: s.expense };
  });
  const expCats = byCategory(data.txs, 'expense');

  const bought = data.items.filter((i) => inP(i.boughtAt));
  const shopSpend = bought.reduce((a, i) => a + (i.realPrice ?? i.estimatedPrice ?? 0) * 1, 0);
  const topProducts = Object.entries(bought.reduce<Record<string, number>>((a, i) => ({ ...a, [i.name]: (a[i.name] ?? 0) + 1 }), {})).sort((x, y) => y[1] - x[1]).slice(0, 6);

  const plansDone = data.plans.filter((p) => p.status === 'done' && inP(p.date ?? p.updatedAt));
  const tripsIn = data.trips.filter((t) => (t.startDate && t.startDate <= T) && ((t.endDate ?? t.startDate) >= F));
  const tripSpend = data.txs.filter((t) => t.tripId).reduce((a, t) => a + myAmount(t), 0);
  const recipeMap = new Map(data.recipes.map((r) => [r.id, r.title]));
  const topRecipes = Object.entries(data.meals.filter((m) => m.recipeId).reduce<Record<string, number>>((a, m) => ({ ...a, [m.recipeId!]: (a[m.recipeId!] ?? 0) + 1 }), {})).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const mealsBySlot = MEAL_SLOTS.map((s) => ({ name: s.label, value: data.meals.filter((m) => m.slot === s.value).length })).filter((x) => x.value);
  const walks = data.petLogs.filter((l) => l.kind === 'walk');
  const fuel = data.vehicleRecords.filter((r) => r.kind === 'fuel');
  const notesCreated = data.notes.filter((n) => inP(n.createdAt)).length;

  const empty = !tasksDone.length && !tasksCreated.length && !data.txs.length && !bought.length && !data.memories.length && !data.meals.length && !plansDone.length && !data.petLogs.length && !data.vehicleRecords.length && !notesCreated;
  const periodLabel = period === 'custom' ? `${fmt(from, 'd MMM yyyy')} – ${fmt(to, 'd MMM yyyy')}` : period === 'week' ? `Semana del ${fmt(from, 'd MMM')}` : period === 'month' ? capitalize(fmt(from, 'MMMM yyyy')) : period === 'quarter' ? `${fmt(from, 'QQQ yyyy')}` : fmt(from, 'yyyy');

  return (
    <Page wide>
      <PageHeader title="Estadísticas" subtitle={periodLabel} icon={meta.icon} color={meta.color} />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Segmented<Period> value={period} onChange={setPeriod} layoutId="stats-period" options={[{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'quarter', label: 'Trimestre' }, { value: 'year', label: 'Año' }, { value: 'custom', label: 'Personalizado' }]} />
        {period === 'custom' && (
          <div className="flex gap-2">
            <Field label="Desde" htmlFor="s-from"><Input id="s-from" type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></Field>
            <Field label="Hasta" htmlFor="s-to"><Input id="s-to" type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></Field>
          </div>
        )}
      </div>

      {empty ? (
        <EmptyState icon={meta.icon} title="Sin datos en este periodo" description="Las estadísticas se calculan únicamente con tus datos reales. Prueba con otro periodo o empieza a registrar actividad." color={meta.color} />
      ) : (
        <div className="space-y-8">
          <section>
            <SectionTitle title="Resumen" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
              <Stat label="Tareas completadas" value={tasksDone.length} icon={CircleCheck} color="#4F7063" hint={completion !== null ? `${completion}% de las que vencían` : undefined} />
              <Stat label="Gastos" value={formatMoney(fin.expense)} icon={Wallet} color="#D65C5C" />
              <Stat label="Ingresos" value={formatMoney(fin.income)} color="#36A269" />
              <Stat label="Balance" value={formatMoney(fin.balance)} hint={fin.income ? `Ahorro ${fin.savingsRate}%` : undefined} />
              <Stat label="Productos comprados" value={bought.length} icon={ShoppingBasket} color="#6E9E7A" />
              <Stat label="Recuerdos" value={data.memories.length} icon={Images} color="#C58C6E" />
              <Stat label="Planes realizados" value={plansDone.length} icon={Sparkles} color="#9A86C5" />
              <Stat label="Viajes" value={tripsIn.length} icon={Plane} color="#5F95B5" hint={tripSpend ? formatMoney(tripSpend) : undefined} />
              <Stat label="Comidas planificadas" value={data.meals.length} icon={UtensilsCrossed} color="#C9A15A" />
              <Stat label="Notas nuevas" value={notesCreated} icon={StickyNote} color="#C9A15A" />
              <Stat label="Paseos" value={walks.length} icon={PawPrint} color="#B5895F" hint={walks.length ? `${walks.reduce((a, w) => a + (w.value ?? 0), 0)} min` : undefined} />
              <Stat label="Combustible" value={formatMoney(fuel.reduce((a, r) => a + (r.cost ?? 0), 0))} icon={Car} color="#6B7FA8" />
            </div>
          </section>

          <section>
            <SectionTitle title="Productividad" />
            <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
              <ChartCard title="Tareas creadas y completadas" empty={!tasksDone.length && !tasksCreated.length}>
                <BarsChart data={taskSeries} bars={[{ key: 'creadas', name: 'Creadas', color: '#8298C5' }, { key: 'hechas', name: 'Completadas', color: '#36A269' }]} />
              </ChartCard>
              <ChartCard title="Completadas por categoría" empty={!taskByCat.length}><DonutChart data={taskByCat} /></ChartCard>
            </div>
          </section>

          <section>
            <SectionTitle title="Economía" />
            <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
              <ChartCard title="Ingresos y gastos" empty={!data.txs.length}>
                <TrendChart money data={finSeries} lines={[{ key: 'income', name: 'Ingresos', color: '#36A269' }, { key: 'expense', name: 'Gastos', color: '#D65C5C' }]} />
              </ChartCard>
              <ChartCard title="Gastos por categoría" empty={!expCats.length}><DonutChart money data={expCats} /></ChartCard>
            </div>
          </section>

          <section>
            <SectionTitle title="Hogar y compra" />
            <div className="grid gap-4 md:grid-cols-3">
              <section className="card p-4">
                <h3 className="mb-3 font-bold">Productos más comprados</h3>
                {!topProducts.length ? <p className="text-sm text-muted">Sin compras en el periodo.</p> : (
                  <ol className="space-y-1.5 text-sm">{topProducts.map(([n, c]) => <li key={n} className="flex justify-between"><span className="truncate">{n}</span><span className="font-semibold tabular">{c}</span></li>)}</ol>
                )}
                {shopSpend > 0 && <p className="mt-3 border-t border-line pt-2 text-xs text-muted">Importe registrado en la lista: <b className="text-ink">{formatMoney(shopSpend)}</b></p>}
              </section>
              <section className="card p-4">
                <h3 className="mb-3 font-bold">Recetas más planificadas</h3>
                {!topRecipes.length ? <p className="text-sm text-muted">Sin recetas en el menú del periodo.</p> : (
                  <ol className="space-y-1.5 text-sm">{topRecipes.map(([id, c]) => <li key={id} className="flex justify-between"><span className="truncate">{recipeMap.get(id) ?? 'Receta eliminada'}</span><span className="font-semibold tabular">{c}</span></li>)}</ol>
                )}
              </section>
              <ChartCard title="Comidas por momento del día" empty={!mealsBySlot.length}><DonutChart data={mealsBySlot} height={200} /></ChartCard>
            </div>
          </section>
          <p className="text-center text-xs text-muted">Todas las cifras se calculan en tu dispositivo a partir de tus registros.</p>
        </div>
      )}
    </Page>
  );
}
