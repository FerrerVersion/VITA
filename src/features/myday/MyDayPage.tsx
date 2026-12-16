import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format, parseISO } from 'date-fns';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Clock, Sun } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { CheckCircle, Input, Segmented } from '@/components/ui/Field';
import { ProgressRing } from '@/components/ui/Progress';
import { Stat } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useProfile } from '@/hooks/useData';
import { usePrefs } from '@/hooks/usePrefs';
import { daySummary, getMyDay, type DayItem } from '@/services/life/myday';
import { toggleHabit } from '@/services/life/habits';
import { completeTask, uncompleteTask } from '@/services/recurring';
import { setField } from '@/components/shared/actions';
import { capitalize, fmt, greeting, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

type Filter = 'all' | 'pending' | 'done';

/** Completa en el módulo original: Mi día no guarda copias. */
export async function completeDayItem(item: DayItem, date = todayISO()) {
  const c = item.complete;
  if (!c) return;
  if (c.kind === 'task') {
    const t = await db.tasks.get(c.id);
    if (t) await (t.status === 'completed' ? uncompleteTask(t) : completeTask(t));
  } else if (c.kind === 'habit') {
    const h = await db.habits.get(c.id);
    if (h) await toggleHabit(h, date);
  } else if (c.kind === 'plan') await setField('plans', c.id, { status: item.done ? 'planned' : 'done' });
  else if (c.kind === 'phase') await setField('projectPhases', c.id, { done: item.done ? 0 : 1 });
  else if (c.kind === 'tripItem') await setField('tripItems', c.id, { done: item.done ? 0 : 1 });
}

export function useMyDay(date: string) {
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  // Se recalcula cuando cambia cualquier dato relevante.
  const stampKey = useLiveQuery(async () => {
    const rows = await Promise.all([db.tasks.toArray(), db.habitLogs.toArray(), db.routineRuns.toArray(), db.habits.toArray(), db.routines.toArray(), db.subscriptions.toArray(), db.loanPayments.toArray()]);
    const parts = rows.map((list) => (list as { id: string; updatedAt?: string }[]).map((r) => `${r.id}${r.updatedAt ?? ''}`).join());
    return `${parts.join('|')}|${await db.events.count()}|${await db.plans.count()}|${await db.meals.count()}|${await db.workoutSessions.count()}|${await db.transactions.count()}|${await db.healthLogs.count()}|${await db.projectPhases.toArray().then((x) => x.map((p) => p.done).join())}|${await db.tripItems.toArray().then((x) => x.map((p) => p.done).join())}|${await db.plans.toArray().then((x) => x.map((p) => p.status).join())}`;
  }, []);
  const [data, setData] = useState<{ items: DayItem[]; summary: Awaited<ReturnType<typeof daySummary>> } | null>(null);
  useEffect(() => {
    let alive = true;
    getMyDay(date, weekStartsOn).then(async ({ items }) => {
      const summary = await daySummary(date, items);
      if (alive) setData({ items, summary });
    });
    return () => {
      alive = false;
    };
  }, [date, weekStartsOn, stampKey]);
  return data;
}

export default function MyDayPage() {
  const profile = useProfile();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [filter, setFilter] = useState<Filter>('all');
  const data = useMyDay(date);
  const items = (data?.items ?? []).filter((i) => (filter === 'all' ? true : filter === 'done' ? i.done : !i.done));
  const timed = items.filter((i) => i.time);
  const untimed = items.filter((i) => !i.time);
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const s = data?.summary;
  const shift = (d: number) => setDate(format(addDays(parseISO(date), d), 'yyyy-MM-dd'));

  return (
    <Page>
      <section className="relative mb-4 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#E5A94D,#D0834F)] p-5 text-white shadow-lift">
        <span aria-hidden className="absolute -top-16 -right-10 size-48 rounded-full bg-white/20 blur-2xl" />
        <div className="relative flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm opacity-90">{greeting()}{profile?.name ? `, ${profile.name}` : ''}</p>
            <h1 className="text-2xl font-bold">{date === today ? 'Mi día' : date === tomorrow ? 'Mañana' : capitalize(fmt(date, "EEEE d 'de' MMMM"))}</h1>
            <p className="text-sm opacity-90">{capitalize(fmt(date, "EEEE d 'de' MMMM yyyy"))}</p>
          </div>
          <ProgressRing value={s?.pct ?? 0} size={76} stroke={7} color="#fff" track="rgba(255,255,255,.3)"><span className="text-sm font-bold">{s?.pct ?? 0}%</span></ProgressRing>
        </div>
      </section>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <IconButton icon={ChevronLeft} label="Día anterior" onClick={() => shift(-1)} />
        <Button size="sm" variant={date === today ? 'soft' : 'ghost'} onClick={() => setDate(today)}>Hoy</Button>
        <Button size="sm" variant={date === tomorrow ? 'soft' : 'ghost'} onClick={() => setDate(tomorrow)}>Mañana</Button>
        <Input type="date" aria-label="Elegir fecha" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-9 w-auto text-sm" />
        <IconButton icon={ChevronRight} label="Día siguiente" onClick={() => shift(1)} />
        <Segmented<Filter> size="sm" className="ml-auto" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Todo' }, { value: 'pending', label: 'Pendientes' }, { value: 'done', label: 'Completadas' }]} />
      </div>
      {s && (
        <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Actividades" value={`${s.done}/${s.planned}`} hint="completadas" />
          <Stat label="Tareas pendientes" value={s.pendingTasks} />
          <Stat label="Hábitos cumplidos" value={`${s.habitsDone}/${s.habitsTotal}`} />
          <Stat label="Gastos del día" value={formatMoney(s.spent)} hint={s.activeMinutes ? `${s.activeMinutes} min de actividad` : 'Sin actividad registrada'} />
        </section>
      )}
      {!data ? null : !data.items.length ? (
        <EmptyState icon={Sun} title="Un día despejado" description="Aquí aparecerán tus tareas, eventos, hábitos, rutinas, comidas, entrenamientos, pagos y planes del día." color="#E5A94D" />
      ) : (
        <div className="space-y-5">
          {timed.length > 0 && (
            <section className="relative space-y-2 border-l-2 border-line pl-4">
              <AnimatePresence initial={false}>{timed.map((i) => <Row key={i.key} item={i} date={date} />)}</AnimatePresence>
            </section>
          )}
          {untimed.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">Sin hora</h2>
              <div className="space-y-2"><AnimatePresence initial={false}>{untimed.map((i) => <Row key={i.key} item={i} date={date} />)}</AnimatePresence></div>
            </section>
          )}
          {!items.length && <p className="text-center text-sm text-muted">Nada en este filtro.</p>}
        </div>
      )}
    </Page>
  );
}

function Row({ item, date }: { item: DayItem; date: string }) {
  return (
    <motion.div layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="card relative flex items-center gap-3 p-3">
      {item.time && <span className="absolute top-1/2 -left-[23px] size-3 -translate-y-1/2 rounded-full border-2 border-bg" style={{ background: item.color }} />}
      {item.complete ? <CheckCircle checked={item.done} onChange={() => completeDayItem(item, date)} color={item.color} /> : <span className="size-6 shrink-0 rounded-full" style={{ background: `color-mix(in oklab, ${item.color} 30%, transparent)` }} />}
      <Link to={item.link ?? '#'} className="min-w-0 flex-1">
        <span className={cn('block truncate font-semibold', item.done && 'text-muted line-through')}>{item.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {item.time && <span className="flex items-center gap-1"><Clock size={11} />{item.time}</span>}
          <span>{item.module}</span>
          {item.subtitle && <span className="truncate">{item.subtitle}</span>}
        </span>
      </Link>
    </motion.div>
  );
}
