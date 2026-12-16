import { useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Printer, Star } from 'lucide-react';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { BarsChart, ChartCard, DonutChart } from '@/components/ui/Charts';
import { BlobImage } from '@/components/ui/Media';
import { buildReport } from '@/services/reports';
import { setV2, useV2 } from '@/services/system/settings2';
import { MOOD_EMOJI } from '@/services/life/health';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

type Kind = 'month' | 'year';

/** Informes mensual y anual. «Imprimir / PDF» usa el diálogo del navegador: no se envía nada fuera. */
export default function ReportsPage() {
  const meta = MODULE_BY_KEY.reports;
  const v2 = useV2();
  const [kind, setKind] = useState<Kind>('month');
  const [ref, setRef] = useState(() => format(new Date(), 'yyyy-MM-01'));
  const from = kind === 'month' ? ref : `${ref.slice(0, 4)}-01-01`;
  const to = kind === 'month' ? format(addMonths(parseISO(ref), 1), 'yyyy-MM-dd') : `${Number(ref.slice(0, 4)) + 1}-01-01`;
  const r = useLiveQuery(() => buildReport(from, to), [from, to]);
  const shift = (d: number) => setRef(format(addMonths(parseISO(ref), kind === 'month' ? d : d * 12), 'yyyy-MM-01'));
  const label = kind === 'month' ? capitalize(fmt(ref, 'MMMM yyyy')) : ref.slice(0, 4);
  const year = ref.slice(0, 4);
  const highlights = v2.yearHighlights?.[year] ?? [];
  const toggleHighlight = (id: string) => setV2({ yearHighlights: { ...(v2.yearHighlights ?? {}), [year]: highlights.includes(id) ? highlights.filter((x) => x !== id) : [...highlights, id] } });
  const memories = r ? (kind === 'year' && highlights.length ? r.memories.filter((m) => highlights.includes(m.id)) : r.memories) : [];

  return (
    <Page wide>
      <PageHeader title="Informes" subtitle="Tu mes y tu año, con tus datos" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Printer} onClick={() => window.print()} className="print:hidden">Imprimir / PDF</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Segmented<Kind> value={kind} onChange={setKind} options={[{ value: 'month', label: 'Mensual' }, { value: 'year', label: 'Anual' }]} />
        <IconButton icon={ChevronLeft} label="Anterior" onClick={() => shift(-1)} />
        <span className="min-w-32 text-center font-semibold">{label}</span>
        <IconButton icon={ChevronRight} label="Siguiente" onClick={() => shift(1)} />
      </div>
      {!r ? <div className="h-60" /> : (
        <article className="space-y-4">
          <h2 className="hidden text-2xl font-bold print:block">Informe {kind === 'month' ? 'mensual' : 'anual'} · {label}</h2>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Ingresos" value={formatMoney(r.finance.income)} color="#36A269" />
            <Stat label="Gastos" value={formatMoney(r.finance.expenses)} color="#D65C5C" />
            <Stat label="Ahorro" value={formatMoney(r.finance.savings)} hint={`${r.finance.savingsRate} % de los ingresos`} />
            <Stat label="Tareas completadas" value={r.tasksDone} hint={`${r.tasksCreated} creadas`} />
            <Stat label="Hábitos cumplidos" value={r.habitChecks} hint={r.habitBest ? `Mejor: ${r.habitBest.name} (${r.habitBest.count})` : undefined} />
            <Stat label="Entrenamientos" value={r.workouts} hint={r.workoutMinutes ? `${Math.round(r.workoutMinutes / 60)} h en total` : undefined} />
            <Stat label="Diario" value={`${r.journalEntries} entradas`} hint={r.avgMood ? `Ánimo medio ${MOOD_EMOJI[Math.round(r.avgMood)]} ${r.avgMood}` : undefined} />
            <Stat label="Planes y viajes" value={`${r.plansDone} · ${r.trips.length}`} hint="planes realizados · viajes" />
          </section>
          {(r.goalsCompleted > 0 || r.projectsCompleted > 0 || r.weight) && (
            <section className="card p-4 text-sm">
              {r.goalsCompleted > 0 && <p>🎯 {r.goalsCompleted} objetivos completados</p>}
              {r.projectsCompleted > 0 && <p>🚀 {r.projectsCompleted} proyectos completados</p>}
              {r.weight && <p>⚖️ Peso: {r.weight.first} kg → {r.weight.last} kg ({r.weight.last - r.weight.first > 0 ? '+' : ''}{Math.round((r.weight.last - r.weight.first) * 10) / 10} kg)</p>}
            </section>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Gastos por categoría" empty={!r.finance.topCategories.length}><DonutChart data={r.finance.topCategories} money /></ChartCard>
            {r.finance.months ? (
              <ChartCard title="Mes a mes"><BarsChart data={r.finance.months.map((m) => ({ label: fmt(`${m.month}-01`, 'MMM'), ingresos: m.income, gastos: m.expenses }))} bars={[{ key: 'ingresos', name: 'Ingresos', color: '#36A269' }, { key: 'gastos', name: 'Gastos', color: '#D65C5C' }]} money /></ChartCard>
            ) : (
              <section className="card p-4"><h3 className="mb-2 font-bold">Viajes</h3>{r.trips.length ? r.trips.map((t) => <Link key={t.id} to={`/viajes/${t.id}`} className="block py-1 text-sm">{t.name}{t.startDate ? ` · ${formatDate(t.startDate)}` : ''}</Link>) : <p className="text-sm text-muted">Sin viajes este mes.</p>}</section>
            )}
          </div>
          <section className="card p-4">
            <h3 className="mb-1 font-bold">{kind === 'year' ? 'Recuerdos destacados' : 'Recuerdos del mes'}</h3>
            {kind === 'year' && <p className="mb-2 text-xs text-muted print:hidden">Marca con la estrella los recuerdos que quieras destacar en el informe anual{highlights.length ? '' : ' (si no marcas ninguno, se muestran todos)'}.</p>}
            {!r.memories.length ? <p className="text-sm text-muted">Sin recuerdos en este periodo.</p> : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {(kind === 'year' ? r.memories : memories).map((m) => {
                  const on = highlights.includes(m.id);
                  if (kind === 'year' && highlights.length && !on) return <div key={m.id} className="print:hidden"><MemoryTile m={m} on={false} onToggle={() => toggleHighlight(m.id)} dim /></div>;
                  return <MemoryTile key={m.id} m={m} on={on} onToggle={kind === 'year' ? () => toggleHighlight(m.id) : undefined} />;
                })}
              </div>
            )}
          </section>
        </article>
      )}
    </Page>
  );
}

function MemoryTile({ m, on, onToggle, dim }: { m: { id: string; title: string; date: string; photoIds?: string[] }; on: boolean; onToggle?: () => void; dim?: boolean }) {
  return (
    <div className={cn('relative overflow-hidden rounded-xl bg-surface-2', dim && 'opacity-50')}>
      {m.photoIds?.[0] ? <BlobImage id={m.photoIds[0]} className="aspect-square w-full" /> : <div className="flex aspect-square items-center justify-center text-3xl">📸</div>}
      <div className="p-2"><p className="truncate text-sm font-semibold">{m.title}</p><p className="text-xs text-muted">{formatDate(m.date)}</p></div>
      {onToggle && <button type="button" aria-label={on ? 'Quitar de destacados' : 'Destacar'} onClick={onToggle} className="absolute top-1.5 right-1.5 rounded-full bg-surface/80 p-1.5 print:hidden"><Star size={14} className={on ? 'fill-[#E5A94D] text-[#E5A94D]' : ''} /></button>}
    </div>
  );
}
