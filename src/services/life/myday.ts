import { getDay, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { getCalendarItems, type CalendarItem } from '@/services/calendar';
import { habitStats, isDue, isPeriodHabit, logDone, sessionMinutes } from './habits';
import { isRoutineDay } from './routines';
import type { Habit, Routine } from '@/types/v2';

export type DayItemSource = CalendarItem['type'] | 'habit' | 'routine' | 'meal' | 'workoutPlan';

export interface DayItem {
  key: string;
  time?: string;
  title: string;
  subtitle?: string;
  source: DayItemSource;
  module: string;
  color: string;
  done: boolean;
  link?: string;
  /** Datos para completar desde Mi día (el cambio se guarda en el módulo original). */
  complete?: { kind: 'task' | 'habit' | 'plan' | 'phase' | 'tripItem'; id: string };
}

const MEAL_TIME: Record<string, string> = { breakfast: '08:00', brunch: '11:00', lunch: '14:00', snack: '17:30', dinner: '21:00' };
const MEAL_LABEL: Record<string, string> = { breakfast: 'Desayuno', brunch: 'Almuerzo', lunch: 'Comida', snack: 'Merienda', dinner: 'Cena' };
const MODULE_OF: Partial<Record<DayItemSource, string>> = {
  event: 'Calendario', task: 'Tareas', birthday: 'Fechas', anniversary: 'Fechas', date: 'Fechas', plan: 'Planes', trip: 'Viajes', vehicle: 'Vehículos', pet: 'Mascotas',
  maintenance: 'Mantenimiento', document: 'Documentos', goal: 'Objetivos', payment: 'Economía', project: 'Proyectos', workout: 'Entrenamiento', tripActivity: 'Viajes',
  habit: 'Hábitos', routine: 'Rutinas', meal: 'Comidas', workoutPlan: 'Entrenamiento',
};

/** Reúne todo lo previsto para un día a partir de los módulos (sin copiar ni inventar registros). */
export async function getMyDay(date: string, weekStartsOn: 0 | 1 = 1): Promise<{ items: DayItem[]; habits: Habit[]; routines: Routine[] }> {
  const [cal, habits, logs, routines, runs, meals, recipes, templates, sessions] = await Promise.all([
    getCalendarItems(date, date),
    db.habits.where('status').equals('active').toArray(),
    db.habitLogs.toArray(),
    db.routines.toArray(),
    db.routineRuns.where('date').equals(date).toArray(),
    db.meals.where('date').equals(date).toArray(),
    db.recipes.toArray(),
    db.workoutTemplates.toArray(),
    db.workoutSessions.where('date').equals(date).toArray(),
  ]);
  const items: DayItem[] = [];
  for (const c of cal) {
    // Los viajes de varios días se muestran como contexto; las demás piezas, tal cual.
    const complete = c.type === 'task' ? { kind: 'task' as const, id: c.sourceId } : c.type === 'plan' ? { kind: 'plan' as const, id: c.sourceId } : c.type === 'project' && c.key.startsWith('phase:') ? { kind: 'phase' as const, id: c.sourceId } : c.type === 'tripActivity' ? { kind: 'tripItem' as const, id: c.sourceId } : undefined;
    items.push({ key: c.key, time: c.time, title: c.title, subtitle: c.subtitle ?? c.location, source: c.type, module: MODULE_OF[c.type] ?? '', color: c.color, done: !!c.done, link: c.link, complete });
  }
  const logsOf = (id: string) => logs.filter((l) => l.habitId === id);
  for (const h of habits) {
    const ls = logsOf(h.id);
    const due = isPeriodHabit(h) ? habitStats(h, ls, date, weekStartsOn).dueToday || logDone(h, ls.find((l) => l.date === date)) : isDue(h, date);
    if (!due) continue;
    items.push({ key: `habit:${h.id}`, time: h.time, title: `${h.icon ?? ''} ${h.name}`.trim(), subtitle: h.target ? `${ls.find((l) => l.date === date)?.value ?? 0}/${h.target} ${h.type === 'duration' ? 'min' : (h.unit ?? '')}` : undefined, source: 'habit', module: 'Hábitos', color: h.color, done: logDone(h, ls.find((l) => l.date === date)), link: `/habitos/${h.id}`, complete: { kind: 'habit', id: h.id } });
  }
  for (const r of routines.filter((x) => isRoutineDay(x, date))) {
    const run = runs.find((x) => x.routineId === r.id);
    items.push({ key: `routine:${r.id}`, time: r.time, title: `${r.icon ?? ''} ${r.name}`.trim(), subtitle: `${r.steps.length} pasos${r.estimatedMinutes ? ` · ${r.estimatedMinutes} min` : ''}${run && run.status !== 'completed' ? ' · en curso' : ''}`, source: 'routine', module: 'Rutinas', color: r.color, done: run?.status === 'completed', link: `/rutinas/${r.id}` });
  }
  const recipeName = new Map(recipes.map((r) => [r.id, r.title]));
  for (const m of meals) items.push({ key: `meal:${m.id}`, time: MEAL_TIME[m.slot], title: `${MEAL_LABEL[m.slot] ?? 'Comida'}: ${m.recipeId ? (recipeName.get(m.recipeId) ?? m.title ?? '') : (m.title ?? '')}`, source: 'meal', module: 'Comidas', color: '#C9A15A', done: false, link: '/alimentacion' });
  const wd = getDay(parseISO(date));
  for (const t of templates.filter((x) => x.weekdays?.includes(wd))) {
    if (sessions.some((s) => s.templateId === t.id)) continue;
    items.push({ key: `wplan:${t.id}`, title: `Entrenamiento: ${t.name}`, subtitle: `${t.exercises.length} ejercicios`, source: 'workoutPlan', module: 'Entrenamiento', color: '#D0834F', done: false, link: '/entrenamiento?tab=templates' });
  }
  items.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
  return { items, habits, routines };
}

/** Resumen del día con datos reales registrados. */
export async function daySummary(date: string, items: DayItem[]) {
  const [txs, health, sessions, focus] = await Promise.all([
    db.transactions.where('date').equals(date).filter((t) => t.type === 'expense').toArray(),
    db.healthLogs.where('date').equals(date).filter((l) => l.kind === 'activity').toArray(),
    db.workoutSessions.where('date').equals(date).filter((s) => s.status === 'finished').toArray(),
    db.activity.where('module').equals('focus').filter((a) => a.createdAt.startsWith(date)).toArray(),
  ]);
  const actionable = items.filter((i) => i.source !== 'trip' && i.source !== 'meal' && i.source !== 'payment' && i.source !== 'birthday' && i.source !== 'anniversary' && i.source !== 'date' && i.source !== 'document');
  const done = actionable.filter((i) => i.done).length;
  return {
    planned: actionable.length,
    done,
    pendingTasks: items.filter((i) => i.source === 'task' && !i.done).length,
    habitsDone: items.filter((i) => i.source === 'habit' && i.done).length,
    habitsTotal: items.filter((i) => i.source === 'habit').length,
    spent: txs.reduce((a, t) => a + t.amount, 0),
    activeMinutes: health.reduce((a, l) => a + (l.minutes ?? 0), 0) + sessions.reduce((a, s) => a + sessionMinutes(s), 0) + focus.reduce((a, f) => a + (f.minutes ?? 0), 0),
    pct: actionable.length ? Math.round((done / actionable.length) * 100) : 0,
  };
}
