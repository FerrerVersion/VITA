import { addMonths, format, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { computeMonth, type MonthResult } from '@/services/finance2/closes';
import { summarize } from '@/services/finance';
import { sessionMinutes } from '@/services/life/habits';

export interface LifeReport {
  from: string;
  /** Exclusivo. */
  to: string;
  finance: { income: number; expenses: number; savings: number; savingsRate: number; topCategories: { name: string; value: number }[]; months?: MonthResult[] };
  tasksDone: number;
  tasksCreated: number;
  habitChecks: number;
  habitBest?: { name: string; count: number };
  workouts: number;
  workoutMinutes: number;
  journalEntries: number;
  avgMood?: number;
  plansDone: number;
  memories: { id: string; title: string; date: string; photoIds?: string[] }[];
  trips: { id: string; name: string; startDate?: string }[];
  goalsCompleted: number;
  projectsCompleted: number;
  weight?: { first: number; last: number };
}

/** Informe de un periodo con datos reales (nada estimado ni inventado). */
export async function buildReport(from: string, to: string): Promise<LifeReport> {
  const inRange = (d?: string) => !!d && d >= from && d < to;
  const [txs, tasks, habitLogs, habits, sessions, journal, plans, memories, trips, goals, projects, weights, accounts, budgets] = await Promise.all([
    db.transactions.toArray(), db.tasks.toArray(), db.habitLogs.where('date').between(from, to, true, false).toArray(), db.habits.toArray(),
    db.workoutSessions.where('date').between(from, to, true, false).filter((s) => s.status === 'finished').toArray(), db.journal.where('date').between(from, to, true, false).toArray(),
    db.plans.toArray(), db.memories.toArray(), db.trips.toArray(), db.goals.toArray(), db.projects.toArray(),
    db.healthLogs.where('[kind+date]').between(['weight', from], ['weight', to], true, false).sortBy('date'), db.accounts.toArray(), db.budgets.toArray(),
  ]);
  const periodTxs = txs.filter((t) => inRange(t.date));
  const s = summarize(periodTxs);
  const cat = new Map<string, number>();
  for (const t of periodTxs) if (t.type === 'expense') cat.set(t.category ?? 'Otros', (cat.get(t.category ?? 'Otros') ?? 0) + t.amount);
  const months: MonthResult[] = [];
  for (let m = parseISO(from); format(m, 'yyyy-MM-dd') < to; m = addMonths(m, 1)) months.push(computeMonth(format(m, 'yyyy-MM'), txs, accounts, budgets));
  const done = habitLogs.filter((l) => l.done);
  const perHabit = new Map<string, number>();
  for (const l of done) perHabit.set(l.habitId, (perHabit.get(l.habitId) ?? 0) + 1);
  const best = [...perHabit.entries()].sort((a, b) => b[1] - a[1])[0];
  const moods = journal.filter((j) => j.mood);
  return {
    from, to,
    finance: { income: s.income, expenses: s.expense, savings: s.income - s.expense, savingsRate: s.income ? Math.round(((s.income - s.expense) / s.income) * 100) : 0, topCategories: [...cat.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6), months: months.length > 1 ? months : undefined },
    tasksDone: tasks.filter((t) => t.status === 'completed' && inRange(t.completedAt?.slice(0, 10))).length,
    tasksCreated: tasks.filter((t) => inRange(t.createdAt.slice(0, 10))).length,
    habitChecks: done.length,
    habitBest: best ? { name: habits.find((h) => h.id === best[0])?.name ?? 'Hábito', count: best[1] } : undefined,
    workouts: sessions.length,
    workoutMinutes: sessions.reduce((a, x) => a + sessionMinutes(x), 0),
    journalEntries: journal.length,
    avgMood: moods.length ? Math.round((moods.reduce((a, j) => a + (j.mood ?? 0), 0) / moods.length) * 10) / 10 : undefined,
    plansDone: plans.filter((p) => p.status === 'done' && inRange(p.date)).length,
    memories: memories.filter((m) => inRange(m.date)).sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ id: m.id, title: m.title, date: m.date, photoIds: m.photoIds })),
    trips: trips.filter((t) => inRange(t.startDate) && t.status !== 'cancelled').map((t) => ({ id: t.id, name: t.name, startDate: t.startDate })),
    goalsCompleted: goals.filter((g) => g.status === 'completed' && inRange(g.updatedAt.slice(0, 10))).length,
    projectsCompleted: projects.filter((p) => p.status === 'completed' && inRange(p.updatedAt.slice(0, 10))).length,
    weight: weights.length >= 2 && weights[0].weight && weights.at(-1)!.weight ? { first: weights[0].weight!, last: weights.at(-1)!.weight! } : undefined,
  };
}
