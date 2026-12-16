import { addDays, differenceInCalendarDays, endOfMonth, format, getDay, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { db } from '@/database/db';
import { uuid, nowISO } from '@/utils/id';
import { todayISO } from '@/utils/dates';
import { logEvent } from '@/services/system/activityLog';
import type { Habit, HabitLog } from '@/types/v2';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

export const HABIT_TYPES = [
  { value: 'check', label: 'Completar o no' },
  { value: 'quantity', label: 'Cantidad' },
  { value: 'duration', label: 'Duración (minutos)' },
  { value: 'avoid', label: 'Evitar una actividad' },
];

export const HABIT_FREQUENCIES = [
  { value: 'daily', label: 'Diaria' },
  { value: 'weekdays', label: 'Días concretos' },
  { value: 'timesPerWeek', label: 'Veces por semana' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensual' },
  { value: 'interval', label: 'Cada N días' },
];

export const HABIT_COLORS = ['#36A269', '#4F7063', '#5F95B5', '#8298C5', '#9A86C5', '#D07A8C', '#D08A5C', '#E5A94D', '#C9A15A', '#7D8A99'];

/** Hábitos que se miden por periodos (semana o mes) en lugar de por días concretos. */
export const isPeriodHabit = (h: Pick<Habit, 'frequency'>) => h.frequency === 'weekly' || h.frequency === 'monthly' || h.frequency === 'timesPerWeek';

/** ¿Toca hacer el hábito ese día? Para hábitos por periodo, cualquier día del periodo cuenta. */
export function isDue(h: Habit, date: string): boolean {
  if (h.status !== 'active' || date < h.startDate) return false;
  switch (h.frequency) {
    case 'daily':
      return true;
    case 'weekdays':
      return (h.weekdays?.length ? h.weekdays : [0, 1, 2, 3, 4, 5, 6]).includes(getDay(parseISO(date)));
    case 'interval':
      return differenceInCalendarDays(parseISO(date), parseISO(h.startDate)) % Math.max(1, h.intervalDays ?? 1) === 0;
    default:
      return true;
  }
}

/** ¿Cuenta un registro como cumplido? En cantidad/duración se exige alcanzar el objetivo. */
export function logDone(h: Habit, log?: Pick<HabitLog, 'done' | 'value'>): boolean {
  if (!log) return false;
  if ((h.type === 'quantity' || h.type === 'duration') && h.target) return log.value >= h.target;
  return log.done === 1;
}

function periodOf(h: Habit, date: string, weekStartsOn: 0 | 1): { key: string; from: string; to: string; required: number } {
  const d = parseISO(date);
  if (h.frequency === 'monthly') return { key: date.slice(0, 7), from: iso(startOfMonth(d)), to: iso(endOfMonth(d)), required: 1 };
  const s = startOfWeek(d, { weekStartsOn });
  return { key: iso(s), from: iso(s), to: iso(addDays(s, 6)), required: h.frequency === 'timesPerWeek' ? Math.max(1, h.timesPerWeek ?? 1) : 1 };
}

export interface HabitStats {
  current: number;
  best: number;
  /** Porcentaje de cumplimiento en los últimos 30 días (o desde el inicio). */
  rate: number;
  doneToday: boolean;
  dueToday: boolean;
  /** Progreso del periodo actual en hábitos por periodo. */
  periodDone: number;
  periodRequired: number;
  unit: 'días' | 'semanas' | 'meses';
}

/**
 * Rachas según la frecuencia real: los días en que no toca no rompen la racha,
 * y el día (o periodo) en curso sin completar tampoco.
 */
export function habitStats(h: Habit, logs: HabitLog[], today = todayISO(), weekStartsOn: 0 | 1 = 1): HabitStats {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const done = (d: string) => logDone(h, byDate.get(d));
  const start = h.startDate > today ? today : h.startDate;
  if (isPeriodHabit(h)) {
    const periods: { key: string; ok: boolean; current: boolean; count: number; required: number }[] = [];
    let cursor = start;
    const seen = new Set<string>();
    while (cursor <= today) {
      const p = periodOf(h, cursor, weekStartsOn);
      if (!seen.has(p.key)) {
        seen.add(p.key);
        let count = 0;
        for (let d = p.from; d <= p.to; d = iso(addDays(parseISO(d), 1))) if (done(d)) count++;
        periods.push({ key: p.key, ok: count >= p.required, current: p.from <= today && today <= p.to, count, required: p.required });
      }
      cursor = iso(addDays(parseISO(p.to), 1));
    }
    let best = 0;
    let run = 0;
    for (const p of periods) {
      if (p.ok) best = Math.max(best, ++run);
      else if (!p.current) run = 0;
    }
    let current = 0;
    for (let i = periods.length - 1; i >= 0; i--) {
      const p = periods[i];
      if (p.ok) current++;
      else if (p.current) continue;
      else break;
    }
    const last = periods[periods.length - 1];
    const recent = periods.filter((p) => !p.current).slice(-4);
    const rate = recent.length ? Math.round((recent.filter((p) => p.ok).length / recent.length) * 100) : last?.ok ? 100 : 0;
    return { current, best, rate, doneToday: done(today), dueToday: h.status === 'active' && !(last?.ok ?? false), periodDone: last?.count ?? 0, periodRequired: last?.required ?? 1, unit: h.frequency === 'monthly' ? 'meses' : 'semanas' };
  }
  // Hábitos por días
  let best = 0;
  let run = 0;
  let current = 0;
  const dueDays: string[] = [];
  for (let d = start; d <= today; d = iso(addDays(parseISO(d), 1))) if (isDue(h, d)) dueDays.push(d);
  for (const d of dueDays) {
    if (done(d)) best = Math.max(best, ++run);
    else if (d !== today) run = 0;
  }
  for (let i = dueDays.length - 1; i >= 0; i--) {
    const d = dueDays[i];
    if (done(d)) current++;
    else if (d === today) continue;
    else break;
  }
  const from30 = iso(addDays(parseISO(today), -29));
  const window = dueDays.filter((d) => d >= from30 && (d < today || done(d)));
  const rate = window.length ? Math.round((window.filter(done).length / window.length) * 100) : 0;
  return { current, best, rate, doneToday: done(today), dueToday: isDue(h, today), periodDone: done(today) ? 1 : 0, periodRequired: 1, unit: 'días' };
}

/** Guarda (o corrige) el registro de un día. Un registro por hábito y día: nunca se duplica. */
export async function setHabitLog(h: Habit, date: string, patch: { value?: number; done?: boolean; note?: string; source?: HabitLog['source'] }) {
  const existing = await db.habitLogs.where('[habitId+date]').equals([h.id, date]).first();
  const value = patch.value ?? existing?.value ?? (patch.done ? 1 : 0);
  const doneFlag = patch.done ?? ((h.type === 'quantity' || h.type === 'duration') && h.target ? value >= h.target : value > 0);
  const wasDone = existing ? logDone(h, existing) : false;
  const now = nowISO();
  if (existing) await db.habitLogs.update(existing.id, { value, done: doneFlag ? 1 : 0, note: patch.note ?? existing.note, source: patch.source ?? existing.source, updatedAt: now });
  else await db.habitLogs.add({ id: uuid(), habitId: h.id, date, value, done: doneFlag ? 1 : 0, note: patch.note, source: patch.source ?? 'manual', createdAt: now, updatedAt: now });
  const isDoneNow = logDone(h, { value, done: doneFlag ? 1 : 0 });
  if (isDoneNow && !wasDone) {
    await logEvent({ table: 'habits', recordId: h.id, action: 'completed', title: h.name, detail: date === todayISO() ? undefined : `Registro del ${date}` });
    const { fireTrigger } = await import('@/services/automations/engine');
    fireTrigger('habit.completed', { table: 'habits', record: h as unknown as Record<string, unknown> });
  }
}

export async function toggleHabit(h: Habit, date = todayISO()) {
  const existing = await db.habitLogs.where('[habitId+date]').equals([h.id, date]).first();
  if (existing && logDone(h, existing)) {
    await db.habitLogs.delete(existing.id);
    return false;
  }
  await setHabitLog(h, date, { done: true, value: h.target && (h.type === 'quantity' || h.type === 'duration') ? h.target : 1 });
  return true;
}

export async function addHabitAmount(h: Habit, amount: number, date = todayISO()) {
  const existing = await db.habitLogs.where('[habitId+date]').equals([h.id, date]).first();
  await setHabitLog(h, date, { value: Math.max(0, (existing?.value ?? 0) + amount), done: undefined });
}

/**
 * Hábitos alimentados por Salud o Entrenamiento (agua, pasos, sueño, minutos de actividad, entrenamientos):
 * el registro del día se recalcula a partir de esos datos, sin duplicar entradas.
 */
export async function syncLinkedHabits(date = todayISO()) {
  const habits = (await db.habits.toArray()).filter((h) => h.healthLink && h.status === 'active');
  if (!habits.length) return;
  const logs = await db.healthLogs.where('date').equals(date).toArray();
  const sessions = await db.workoutSessions.where('date').equals(date).filter((s) => s.status === 'finished').toArray();
  for (const h of habits) {
    let value = 0;
    if (h.healthLink === 'water') value = logs.filter((l) => l.kind === 'water').reduce((a, l) => a + (l.ml ?? 0), 0);
    if (h.healthLink === 'steps') value = logs.filter((l) => l.kind === 'activity').reduce((a, l) => a + (l.steps ?? 0), 0);
    if (h.healthLink === 'sleep') value = logs.filter((l) => l.kind === 'sleep' && !l.nap).reduce((a, l) => a + (l.sleepMinutes ?? 0), 0);
    if (h.healthLink === 'activity') value = logs.filter((l) => l.kind === 'activity').reduce((a, l) => a + (l.minutes ?? 0), 0) + sessions.reduce((a, s) => a + sessionMinutes(s), 0);
    if (h.healthLink === 'workout') value = sessions.length;
    const existing = await db.habitLogs.where('[habitId+date]').equals([h.id, date]).first();
    if (!value && !existing) continue;
    if (existing?.value === value && existing.source === 'health') continue;
    await setHabitLog(h, date, { value, source: h.healthLink === 'workout' ? 'workout' : 'health', done: h.target ? value >= h.target : value > 0 });
  }
}

export function sessionMinutes(s: { startedAt: string; finishedAt?: string }) {
  if (!s.finishedAt) return 0;
  return Math.max(0, Math.round((new Date(s.finishedAt).getTime() - new Date(s.startedAt).getTime()) / 60000));
}
