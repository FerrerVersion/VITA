import type { ComponentType } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format } from 'date-fns';
import { db } from '@/database/db';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { CheckCircle } from '@/components/ui/Field';
import { openForm } from '@/components/shared/formStore';
import { AddButton, Chip, Empty, Loading, Panel, Primary, RowLink, Secondary, Title } from './sections';
import { useMyDay, completeDayItem } from '@/features/myday/MyDayPage';
import { habitDef } from '@/features/habits/def';
import { projectDef } from '@/features/projects/def';
import { subscriptionDef } from '@/features/finance2/def';
import { HabitControl } from '@/features/habits/components';
import { habitStats, isDue, isPeriodHabit, logDone, sessionMinutes } from '@/services/life/habits';
import { isRoutineDay } from '@/services/life/routines';
import { addWater, dayTotals, formatMinutes, MOOD_EMOJI } from '@/services/life/health';
import { sessionVolume } from '@/services/life/training';
import { chargesBetween, isCharging, monthlyEquivalent } from '@/services/finance2/subscriptions';
import { isLiability, loanStatus } from '@/services/finance2/loans';
import { computeWealth } from '@/services/finance2/wealth';
import { forecastBalance } from '@/services/finance2/forecast';
import { projectProgress } from '@/services/life/projects';
import { useV2 } from '@/services/system/settings2';
import { usePrefs } from '@/hooks/usePrefs';
import { countdownLabel, daysUntil, formatDate, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

function MyDaySection() {
  const data = useMyDay(todayISO());
  const pending = data?.items.filter((i) => !i.done).slice(0, 6);
  return (
    <Panel>
      <Title k="myDay" title="Mi día" action={data ? <span className="text-sm font-bold text-muted tabular">{data.summary.pct}%</span> : undefined} />
      {!data ? <Loading /> : !data.items.length ? <Empty k="myDay" title="Nada previsto para hoy" /> : (
        <>
          <ProgressBar value={data.summary.pct} height={6} className="mb-3" />
          {!pending?.length ? <p className="text-sm text-muted">¡Todo hecho por hoy! 🎉</p> : (
            <ul className="space-y-1">
              {pending.map((i) => (
                <li key={i.key} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-surface-2">
                  {i.complete ? <CheckCircle checked={i.done} onChange={() => completeDayItem(i)} color={i.color} /> : <span className="size-2.5 shrink-0 rounded-full" style={{ background: i.color }} />}
                  <Link to={i.link ?? '/mi-dia'} className="min-w-0 flex-1"><Primary>{i.title}</Primary><Secondary>{[i.time, i.module].filter(Boolean).join(' · ')}</Secondary></Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/mi-dia" className="mt-2 block text-center text-xs font-semibold text-accent-strong">Ver mi día completo</Link>
        </>
      )}
    </Panel>
  );
}

function HabitsSection() {
  const today = todayISO();
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const data = useLiveQuery(async () => {
    const [habits, logs] = await Promise.all([db.habits.where('status').equals('active').toArray(), db.habitLogs.toArray()]);
    return habits.map((h) => ({ h, logs: logs.filter((l) => l.habitId === h.id) })).filter(({ h, logs: ls }) => (isPeriodHabit(h) ? habitStats(h, ls, today, weekStartsOn).dueToday || logDone(h, ls.find((l) => l.date === today)) : isDue(h, today)));
  }, [today, weekStartsOn]);
  const done = data?.filter(({ h, logs }) => logDone(h, logs.find((l) => l.date === today))).length ?? 0;
  return (
    <Panel>
      <Title k="habits" title="Hábitos de hoy" count={data?.length} />
      {!data ? <Loading /> : !data.length ? <Empty k="habits" title="Sin hábitos para hoy" action={<AddButton label="Hábito" onClick={() => openForm(habitDef)} />} /> : (
        <>
          <p className="mb-2 text-sm text-muted">{done} de {data.length} completados</p>
          <ul className="space-y-1.5">
            {data.slice(0, 6).map(({ h, logs }) => {
              const st = habitStats(h, logs, today, weekStartsOn);
              return (
                <li key={h.id} className="flex items-center gap-2">
                  <HabitControl habit={h} logs={logs} date={today} size={34} />
                  <Link to={`/habitos/${h.id}`} className="min-w-0 flex-1"><Primary>{h.icon} {h.name}</Primary></Link>
                  {st.current > 0 && <Chip tone="accent">🔥 {st.current}</Chip>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Panel>
  );
}

function RoutinesSection() {
  const today = todayISO();
  const data = useLiveQuery(async () => {
    const [routines, runs] = await Promise.all([db.routines.toArray(), db.routineRuns.where('date').equals(today).toArray()]);
    return routines.filter((r) => isRoutineDay(r, today)).map((r) => ({ r, run: runs.find((x) => x.routineId === r.id) }));
  }, [today]);
  return (
    <Panel>
      <Title k="routines" title="Rutinas de hoy" count={data?.length} />
      {!data ? <Loading /> : !data.length ? <Empty k="routines" title="Ninguna rutina hoy" /> : (
        <ul className="space-y-1">
          {data.map(({ r, run }) => (
            <RowLink key={r.id} to={run?.status === 'completed' ? `/rutinas/${r.id}` : `/rutinas/${r.id}?run=1`} aside={run?.status === 'completed' ? <Chip tone="accent">Hecha</Chip> : <Chip>{run ? 'Continuar' : 'Empezar'}</Chip>}>
              <Primary>{r.icon} {r.name}</Primary>
              <Secondary>{[r.time, `${r.steps.length} pasos`, r.estimatedMinutes && `${r.estimatedMinutes} min`].filter(Boolean).join(' · ')}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function HealthSection() {
  const today = todayISO();
  const v2 = useV2();
  const logs = useLiveQuery(() => db.healthLogs.where('date').between(format(addDays(new Date(), -1), 'yyyy-MM-dd'), today, true, true).toArray(), [today]);
  const weight = useLiveQuery(() => db.healthLogs.where('kind').equals('weight').reverse().sortBy('date').then((x) => x[0]), []);
  const t = logs ? dayTotals(logs, today) : undefined;
  const sleep = logs?.filter((l) => l.kind === 'sleep').sort((a, b) => b.date.localeCompare(a.date))[0];
  return (
    <Panel>
      <Title k="health" title="Salud hoy" />
      {!t ? <Loading /> : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2">
              <ProgressRing value={(t.water / v2.waterGoalMl) * 100} size={48} stroke={5} color="#4F9BC7"><span className="text-[10px] font-bold">💧</span></ProgressRing>
              <span><Primary>{(t.water / 1000).toFixed(2)} L</Primary><Secondary>de {(v2.waterGoalMl / 1000).toFixed(1)} L</Secondary></span>
            </div>
            <div><Primary>{weight?.weight ? `${weight.weight} kg` : '—'}</Primary><Secondary>{weight ? `Peso · ${formatDate(weight.date)}` : 'Sin peso registrado'}</Secondary></div>
            <div><Primary>{sleep ? formatMinutes(sleep.minutes) : '—'}</Primary><Secondary>Último sueño</Secondary></div>
            <div><Primary>{t.mood ? MOOD_EMOJI[t.mood] : '—'} {t.steps ? `${t.steps.toLocaleString('es-ES')} pasos` : ''}</Primary><Secondary>{t.activityMin ? `${t.activityMin} min de actividad` : 'Ánimo y actividad'}</Secondary></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {v2.waterQuick.map((ml) => <button key={ml} type="button" onClick={() => addWater(ml)} className="rounded-full bg-[color-mix(in_oklab,#4F9BC7_15%,transparent)] px-3 py-1 text-xs font-bold text-[#3B7FA8]">+{ml} ml</button>)}
            <Link to="/salud" className="ml-auto self-center text-xs font-semibold text-accent-strong">Abrir Salud</Link>
          </div>
        </>
      )}
    </Panel>
  );
}

function TrainingSection() {
  const sessions = useLiveQuery(() => db.workoutSessions.orderBy('date').reverse().limit(30).toArray(), []);
  const weekAgo = format(addDays(new Date(), -6), 'yyyy-MM-dd');
  const active = sessions?.find((s) => s.status === 'active');
  const week = sessions?.filter((s) => s.status === 'finished' && s.date >= weekAgo) ?? [];
  const last = sessions?.find((s) => s.status === 'finished');
  return (
    <Panel>
      <Title k="training" title="Entrenamiento" />
      {!sessions ? <Loading /> : !sessions.length ? <Empty k="training" title="Aún no has entrenado" action={<Link to="/entrenamiento" className="text-sm font-semibold text-accent-strong">Empezar</Link>} /> : (
        <>
          {active && <Link to={`/entrenamiento/sesion/${active.id}`} className="mb-2 block rounded-xl bg-accent-soft p-2.5 text-sm font-semibold text-accent-ink">▶ Sesión en curso: {active.name}</Link>}
          <div className="grid grid-cols-2 gap-3">
            <div><Primary>{week.length}</Primary><Secondary>sesiones en 7 días</Secondary></div>
            <div><Primary>{week.reduce((a, s) => a + sessionMinutes(s), 0)} min</Primary><Secondary>tiempo esta semana</Secondary></div>
          </div>
          {last && <Link to={`/entrenamiento/sesion/${last.id}`} className="mt-3 block rounded-xl p-1.5 hover:bg-surface-2"><Primary>Último: {last.name}</Primary><Secondary>{formatDate(last.date)} · {sessionMinutes(last)} min{sessionVolume(last) ? ` · ${Math.round(sessionVolume(last)).toLocaleString('es-ES')} kg` : ''}</Secondary></Link>}
        </>
      )}
    </Panel>
  );
}

function SubscriptionsSection() {
  const currency = usePrefs((s) => s.currency);
  const subs = useLiveQuery(() => db.subscriptions.toArray(), []);
  const active = subs?.filter(isCharging) ?? [];
  const to = format(addDays(new Date(), 30), 'yyyy-MM-dd');
  const upcoming = active.flatMap((s) => chargesBetween(s, todayISO(), to).slice(0, 1).map((d) => ({ s, d }))).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 4);
  return (
    <Panel>
      <Title k="subscriptions" title="Suscripciones" count={active.length} />
      {!subs ? <Loading /> : !active.length ? <Empty k="subscriptions" title="Sin suscripciones activas" action={<AddButton label="Suscripción" onClick={() => openForm(subscriptionDef)} />} /> : (
        <>
          <p className="mb-2 text-sm"><b className="tabular">{formatMoney(active.filter((s) => (s.currency ?? currency) === currency).reduce((a, s) => a + monthlyEquivalent(s), 0), currency)}</b> <span className="text-muted">al mes</span></p>
          <ul className="space-y-1">
            {upcoming.map(({ s, d }) => <RowLink key={s.id} to="/economia/suscripciones" aside={<span className="text-sm font-semibold tabular">{formatMoney(s.amount, s.currency)}</span>}><Primary>{s.icon} {s.name}</Primary><Secondary>{countdownLabel(daysUntil(d))}</Secondary></RowLink>)}
          </ul>
        </>
      )}
    </Panel>
  );
}

function LoansSection() {
  const data = useLiveQuery(async () => {
    const [loans, payments] = await Promise.all([db.loans.filter((l) => l.status !== 'paid').toArray(), db.loanPayments.toArray()]);
    return loans.map((l) => ({ l, st: loanStatus(l, payments.filter((p) => p.loanId === l.id)) }));
  }, []);
  return (
    <Panel>
      <Title k="loans" title="Préstamos" count={data?.length} />
      {!data ? <Loading /> : !data.length ? <Empty k="loans" title="Sin préstamos activos" /> : (
        <ul className="space-y-3">
          {data.slice(0, 4).map(({ l, st }) => (
            <li key={l.id}>
              <Link to={`/economia/prestamos/${l.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
                <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{l.name}</span><span className={cn('shrink-0 font-bold tabular', isLiability(l) ? 'text-danger' : 'text-success')}>{formatMoney(st.outstanding)}</span></div>
                <ProgressBar value={st.progress} height={5} />
                <Secondary>{st.nextDate ? `Próxima cuota ${formatDate(st.nextDate)} · ${formatMoney(st.payment)}` : 'Sin cuotas pendientes'}</Secondary>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function WealthSection() {
  const currency = usePrefs((s) => s.currency);
  const w = useLiveQuery(() => computeWealth(currency), [currency]);
  return (
    <Panel>
      <Title k="wealth" title="Patrimonio neto" />
      {!w ? <Loading /> : (
        <>
          <p className={cn('text-2xl font-bold tabular', w.net < 0 && 'text-danger')}>{formatMoney(w.net, currency)}</p>
          <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
            <div><Secondary>Activos</Secondary><b className="text-success tabular">{formatMoney(w.assets, currency)}</b></div>
            <div><Secondary>Pasivos</Secondary><b className="text-danger tabular">{formatMoney(w.liabilities, currency)}</b></div>
          </div>
        </>
      )}
    </Panel>
  );
}

function ForecastSection() {
  const currency = usePrefs((s) => s.currency);
  const f = useLiveQuery(() => forecastBalance(currency, 30), [currency]);
  return (
    <Panel>
      <Title k="forecast" title="Previsión a 30 días" />
      {!f ? <Loading /> : (
        <>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><Secondary>Saldo actual</Secondary><b className="tabular">{formatMoney(f.start, currency)}</b></div>
            <div><Secondary>Saldo previsto</Secondary><b className={cn('tabular', f.end < 0 && 'text-danger')}>{formatMoney(f.end, currency)}</b></div>
          </div>
          <ul className="mt-2 space-y-1">
            {f.events.slice(0, 4).map((e) => <RowLink key={e.key} to="/economia/previsiones" aside={<span className={cn('text-sm font-semibold tabular', e.amount < 0 ? 'text-danger' : 'text-success')}>{formatMoney(e.amount, currency, { sign: true })}</span>}><Primary>{e.title}</Primary><Secondary>{formatDate(e.date)}</Secondary></RowLink>)}
          </ul>
        </>
      )}
    </Panel>
  );
}

function ProjectsSection() {
  const data = useLiveQuery(async () => {
    const [projects, tasks, phases] = await Promise.all([db.projects.filter((p) => p.status === 'in_progress' || p.status === 'planning').toArray(), db.tasks.where('projectId').above('').toArray(), db.projectPhases.toArray()]);
    return projects.map((p) => ({ p, pct: projectProgress(p, tasks.filter((t) => t.projectId === p.id), phases.filter((x) => x.projectId === p.id)) }));
  }, []);
  return (
    <Panel>
      <Title k="projects" title="Proyectos en marcha" count={data?.length} />
      {!data ? <Loading /> : !data.length ? <Empty k="projects" title="Sin proyectos en marcha" action={<AddButton label="Proyecto" onClick={() => openForm(projectDef)} />} /> : (
        <ul className="space-y-3">
          {data.slice(0, 4).map(({ p, pct }) => (
            <li key={p.id}><Link to={`/proyectos/${p.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
              <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{p.icon} {p.name}</span><span className="shrink-0 font-bold text-muted tabular">{pct}%</span></div>
              <ProgressBar value={pct} color={p.color} height={6} />
              {p.deadline && <Secondary>{countdownLabel(daysUntil(p.deadline))}</Secondary>}
            </Link></li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function JournalSection() {
  const today = todayISO();
  const entries = useLiveQuery(() => db.journal.orderBy('date').reverse().limit(60).toArray(), []);
  const onThisDay = useLiveQuery(() => db.journal.filter((e) => e.date.slice(5) === today.slice(5) && e.date < today.slice(0, 4)).toArray(), [today]);
  const wroteToday = entries?.some((e) => e.date === today);
  return (
    <Panel>
      <Title k="journal" title="Diario" />
      {!entries ? <Loading /> : (
        <>
          {!wroteToday && <Link to="/diario" className="mb-2 block rounded-xl bg-[color-mix(in_oklab,#C27B8E_12%,transparent)] p-3 text-sm font-semibold">✍️ Aún no has escrito hoy</Link>}
          {onThisDay?.[0] && <RowLink to={`/diario/${onThisDay[0].id}`}><Primary>Tal día como hoy ({onThisDay[0].date.slice(0, 4)})</Primary><Secondary>{onThisDay[0].title || onThisDay[0].text.slice(0, 60)}</Secondary></RowLink>}
          <ul className="space-y-1">
            {entries.slice(0, 3).map((e) => <RowLink key={e.id} to={`/diario/${e.id}`}><Primary>{e.mood ? `${MOOD_EMOJI[e.mood]} ` : ''}{e.title || 'Sin título'}</Primary><Secondary>{formatDate(e.date)}</Secondary></RowLink>)}
          </ul>
        </>
      )}
    </Panel>
  );
}

export const HOME_WIDGETS_V2: Record<string, ComponentType> = {
  myDay: MyDaySection,
  habits: HabitsSection,
  routines: RoutinesSection,
  health: HealthSection,
  training: TrainingSection,
  subscriptions: SubscriptionsSection,
  loans: LoansSection,
  wealth: WealthSection,
  forecast: ForecastSection,
  projects: ProjectsSection,
  journal: JournalSection,
};
