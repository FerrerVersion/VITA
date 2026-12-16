import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, eachDayOfInterval, endOfMonth, format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, Plus, Repeat, Trophy } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { BarsChart, ChartCard } from '@/components/ui/Charts';
import { ProgressBar } from '@/components/ui/Progress';
import { openForm } from '@/components/shared/formStore';
import { HabitControl, StreakBadge } from './components';
import { habitDef } from './def';
import { habitStats, isDue, isPeriodHabit, logDone, syncLinkedHabits, toggleHabit } from '@/services/life/habits';
import { setV2, useV2 } from '@/services/system/settings2';
import { usePrefs } from '@/hooks/usePrefs';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, formatDate, todayISO } from '@/utils/dates';
import { cn } from '@/utils/cn';
import type { Habit, HabitLog } from '@/types/v2';
/** Lista vacía estable (evita recalcular memos en cada render). */
const NONE: never[] = [];

type View = 'today' | 'week' | 'month' | 'history' | 'stats';

export default function HabitsPage() {
  const meta = MODULE_BY_KEY.habits;
  const nav = useNavigate();
  const v2 = useV2();
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const [view, setView] = useState<View>((v2.habitView as View) ?? 'today');
  const [showArchived, setShowArchived] = useState(false);
  const habits = useLiveQuery(() => db.habits.toArray(), []);
  const logs = useLiveQuery(() => db.habitLogs.toArray(), []) ?? NONE;
  useEffect(() => {
    syncLinkedHabits().catch(() => undefined);
  }, []);
  const today = todayISO();
  const logsOf = useMemo(() => {
    const m = new Map<string, HabitLog[]>();
    for (const l of logs) m.set(l.habitId, [...(m.get(l.habitId) ?? []), l]);
    return m;
  }, [logs]);
  const all = (habits ?? []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  const active = all.filter((h) => h.status === 'active');
  const shown = showArchived ? all.filter((h) => h.status !== 'active') : active;
  const dueToday = active.filter((h) => (isPeriodHabit(h) ? habitStats(h, logsOf.get(h.id) ?? [], today, weekStartsOn).dueToday || logDone(h, (logsOf.get(h.id) ?? []).find((l) => l.date === today)) : isDue(h, today)));
  const doneToday = dueToday.filter((h) => logDone(h, (logsOf.get(h.id) ?? []).find((l) => l.date === today)));
  const pct = dueToday.length ? Math.round((doneToday.length / dueToday.length) * 100) : 0;
  const setViewPersist = (v: View) => {
    setView(v);
    if (v === 'today' || v === 'week' || v === 'month') setV2({ habitView: v });
  };

  return (
    <Page wide>
      <PageHeader title="Hábitos" subtitle="Pequeñas acciones, cada día" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(habitDef)}>Nuevo hábito</Button>} />
      {!habits ? null : !all.length ? (
        <EmptyState icon={Repeat} title="Crea tu primer hábito" description="Beber agua, leer veinte minutos, entrenar, meditar… Elige la frecuencia y VITA calculará tus rachas." color={meta.color} action={<Button variant="primary" icon={Plus} onClick={() => openForm(habitDef)}>Nuevo hábito</Button>} />
      ) : (
        <>
          <section className="card mb-4 flex items-center gap-4 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">{capitalize(fmt(today, "EEEE d 'de' MMMM"))}</p>
              <p className="text-lg font-bold">{doneToday.length} de {dueToday.length} hábitos de hoy</p>
              <ProgressBar value={pct} color={meta.color} className="mt-2" />
            </div>
            <span className="text-3xl font-bold tabular" style={{ color: meta.color }}>{pct}%</span>
          </section>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Segmented<View> value={view} onChange={setViewPersist} layoutId="habit-view" options={[{ value: 'today', label: 'Hoy' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'history', label: 'Historial' }, { value: 'stats', label: 'Estadísticas' }]} />
            <button type="button" className="ml-auto text-sm font-semibold text-muted hover:text-ink" onClick={() => setShowArchived(!showArchived)}>{showArchived ? 'Ver activos' : 'Pausados y archivados'}</button>
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={view + showArchived} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              {view === 'today' && <TodayView habits={shown} logsOf={logsOf} onOpen={(h) => nav(`/habitos/${h.id}`)} />}
              {view === 'week' && <WeekView habits={shown} logsOf={logsOf} weekStartsOn={weekStartsOn} />}
              {view === 'month' && <MonthView habits={shown} logsOf={logsOf} />}
              {view === 'history' && <HistoryView habits={all} logs={logs} />}
              {view === 'stats' && <StatsView habits={shown} logsOf={logsOf} />}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </Page>
  );
}

function TodayView({ habits, logsOf, onOpen }: { habits: Habit[]; logsOf: Map<string, HabitLog[]>; onOpen: (h: Habit) => void }) {
  const today = todayISO();
  const due = habits.filter((h) => isPeriodHabit(h) || isDue(h, today));
  const notDue = habits.filter((h) => !due.includes(h));
  const row = (h: Habit, dim?: boolean) => {
    const st = habitStats(h, logsOf.get(h.id) ?? []);
    return (
      <motion.li layout key={h.id} className={cn('card flex items-center gap-3 p-3', dim && 'opacity-60')}>
        <button type="button" onClick={() => onOpen(h)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-xl" style={{ background: `color-mix(in oklab, ${h.color} 16%, transparent)` }}>{h.icon ?? '•'}</span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{h.name}</span>
            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
              <StreakBadge habit={h} logs={logsOf.get(h.id) ?? []} />
              {isPeriodHabit(h) && <span>{st.periodDone}/{st.periodRequired} {h.frequency === 'monthly' ? 'este mes' : 'esta semana'}</span>}
              {h.target ? <span>Objetivo {h.target} {h.type === 'duration' ? 'min' : (h.unit ?? '')}</span> : null}
              {h.time && <span>{h.time}</span>}
              {h.healthLink && <span>Automático</span>}
            </span>
          </span>
        </button>
        {h.status === 'active' && !dim && <HabitControl habit={h} logs={logsOf.get(h.id) ?? []} />}
      </motion.li>
    );
  };
  return (
    <div className="space-y-5">
      <ul className="flex flex-col gap-2">{due.map((h) => row(h))}</ul>
      {notDue.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">Hoy no toca</h3>
          <ul className="flex flex-col gap-2">{notDue.map((h) => row(h, true))}</ul>
        </section>
      )}
      {!habits.length && <p className="text-sm text-muted">No hay hábitos en esta vista.</p>}
    </div>
  );
}

function WeekView({ habits, logsOf, weekStartsOn }: { habits: Habit[]; logsOf: Map<string, HabitLog[]>; weekStartsOn: 0 | 1 }) {
  const [ref, setRef] = useState(() => startOfWeek(new Date(), { weekStartsOn }));
  const days = Array.from({ length: 7 }, (_, i) => format(addDays(ref, i), 'yyyy-MM-dd'));
  const today = todayISO();
  return (
    <div className="card p-3">
      <div className="mb-2 flex items-center justify-between">
        <Button size="sm" variant="ghost" onClick={() => setRef(addDays(ref, -7))}>‹ Anterior</Button>
        <span className="text-sm font-semibold">{formatDate(days[0])} – {formatDate(days[6])}</span>
        <Button size="sm" variant="ghost" onClick={() => setRef(addDays(ref, 7))} disabled={days[6] >= today}>Siguiente ›</Button>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,32px)] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_repeat(7,40px)]">
        <span />
        {days.map((d) => <span key={d} className={cn('text-center text-[11px] font-bold uppercase', d === today ? 'text-accent-ink' : 'text-muted')}>{fmt(d, 'EEEEEE')}<br />{fmt(d, 'd')}</span>)}
        {habits.map((h) => {
          const ls = logsOf.get(h.id) ?? [];
          return [
            <Link key={h.id} to={`/habitos/${h.id}`} className="truncate py-1.5 text-sm font-medium">{h.icon} {h.name}</Link>,
            ...days.map((d) => {
              const ok = logDone(h, ls.find((l) => l.date === d));
              const due = isDue(h, d);
              return (
                <button key={h.id + d} type="button" disabled={d > today || h.status !== 'active'} aria-label={`${h.name} ${d}`} onClick={() => toggleHabit(h, d)}
                  className={cn('mx-auto size-7 rounded-lg transition-colors sm:size-8', d > today && 'opacity-30')}
                  style={{ background: ok ? h.color : due ? 'var(--surface-3)' : 'var(--surface-2)' }} />
              );
            }),
          ];
        })}
      </div>
      <p className="mt-2 text-xs text-muted">Toca un día pasado para corregir el registro.</p>
    </div>
  );
}

function MonthView({ habits, logsOf }: { habits: Habit[]; logsOf: Map<string, HabitLog[]> }) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const days = eachDayOfInterval({ start: month, end: endOfMonth(month) }).map((d) => format(d, 'yyyy-MM-dd'));
  const today = todayISO();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Button size="sm" variant="ghost" onClick={() => setMonth(startOfMonth(addDays(month, -1)))}>‹</Button>
        <span className="font-semibold">{capitalize(fmt(month, 'MMMM yyyy'))}</span>
        <Button size="sm" variant="ghost" onClick={() => setMonth(startOfMonth(addDays(endOfMonth(month), 1)))}>›</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {habits.map((h) => {
          const ls = logsOf.get(h.id) ?? [];
          const dueDays = days.filter((d) => d <= today && isDue(h, d));
          const okDays = dueDays.filter((d) => logDone(h, ls.find((l) => l.date === d)));
          const offset = (parseISO(days[0]).getDay() + 6) % 7;
          return (
            <section key={h.id} className="card p-3">
              <div className="mb-2 flex items-center justify-between gap-2"><Link to={`/habitos/${h.id}`} className="truncate font-semibold">{h.icon} {h.name}</Link><span className="text-xs text-muted tabular">{okDays.length}/{dueDays.length}</span></div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
                {days.map((d) => {
                  const ok = logDone(h, ls.find((l) => l.date === d));
                  return <button key={d} type="button" disabled={d > today || h.status !== 'active'} onClick={() => toggleHabit(h, d)} className={cn('aspect-square rounded-md text-[10px] font-semibold', d > today && 'opacity-30')} style={{ background: ok ? h.color : isDue(h, d) ? 'var(--surface-3)' : 'var(--surface-2)', color: ok ? 'white' : 'var(--muted)' }}>{fmt(d, 'd')}</button>;
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function HistoryView({ habits, logs }: { habits: Habit[]; logs: HabitLog[] }) {
  const byId = new Map(habits.map((h) => [h.id, h]));
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 200);
  if (!sorted.length) return <p className="card p-6 text-center text-sm text-muted">Aún no hay registros.</p>;
  return (
    <ul className="card divide-y divide-line">
      {sorted.map((l) => {
        const h = byId.get(l.habitId);
        if (!h) return null;
        return (
          <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="text-lg">{h.icon}</span>
            <span className="min-w-0 flex-1"><Link to={`/habitos/${h.id}`} className="block truncate font-medium">{h.name}</Link><span className="text-xs text-muted">{formatDate(l.date)}{l.source && l.source !== 'manual' ? ` · ${l.source === 'routine' ? 'desde una rutina' : l.source === 'workout' ? 'desde Entrenamiento' : 'desde Salud'}` : ''}</span></span>
            <span className={cn('font-semibold tabular', logDone(h, l) ? 'text-success' : 'text-muted')}>{h.type === 'check' || h.type === 'avoid' ? (logDone(h, l) ? 'Hecho' : '—') : `${l.value} ${h.type === 'duration' ? 'min' : (h.unit ?? '')}`}</span>
          </li>
        );
      })}
    </ul>
  );
}

function StatsView({ habits, logsOf }: { habits: Habit[]; logsOf: Map<string, HabitLog[]> }) {
  const rows = habits.map((h) => ({ h, st: habitStats(h, logsOf.get(h.id) ?? []) }));
  const best = rows.reduce((a, r) => Math.max(a, r.st.best), 0);
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.st.rate, 0) / rows.length) : 0;
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Cumplimiento medio" value={`${avg}%`} hint="últimos 30 días" icon={Repeat} color="#36A269" />
        <Stat label="Mejor racha" value={best} icon={Trophy} color="#E5A94D" />
        <Stat label="Rachas activas" value={rows.filter((r) => r.st.current > 0).length} icon={Flame} color="#D0834F" />
      </section>
      <ChartCard title="Cumplimiento por hábito (30 días)" empty={!rows.length}>
        <BarsChart data={rows.map((r) => ({ label: r.h.name, cumplimiento: r.st.rate }))} bars={[{ key: 'cumplimiento', name: '% cumplido', color: '#36A269' }]} />
      </ChartCard>
      <ul className="card divide-y divide-line">
        {rows.map(({ h, st }) => (
          <li key={h.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="text-lg">{h.icon}</span>
            <Link to={`/habitos/${h.id}`} className="min-w-0 flex-1 truncate font-medium">{h.name}</Link>
            <span className="text-xs text-muted tabular">racha {st.current} · mejor {st.best} {st.unit} · {st.rate}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
