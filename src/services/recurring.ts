import { db } from '@/database/db';
import { createRecord, updateRecord, logActivity } from '@/database/repositories/base';
import { nextOccurrence, occurrencesBetween } from './recurrence';
import { todayISO } from '@/utils/dates';
import { nowISO, uuid } from '@/utils/id';
import type { Task, Transaction } from '@/types/entities';

/**
 * Completa una tarea. Si es recurrente crea la siguiente ocurrencia,
 * comprobando antes que no exista ya (índice [seriesId+dueDate]) para no duplicar.
 */
export async function completeTask(task: Task) {
  await db.transaction('rw', db.tasks, db.activity, async () => {
    await updateRecord('tasks', task.id, { status: 'completed', completedAt: nowISO() });
    await logActivity('tasks', 'completed', task as unknown as Record<string, unknown>);
    if (!task.recurrence) return;
    const seriesId = task.seriesId ?? task.id;
    if (!task.seriesId) await db.tasks.update(task.id, { seriesId });
    const base = task.dueDate ?? todayISO();
    let next = nextOccurrence(base, task.recurrence, base);
    // Si la tarea iba muy atrasada, salta hasta hoy o después.
    const today = todayISO();
    let guard = 0;
    while (next && next < today && guard++ < 500) next = nextOccurrence(base, task.recurrence, next);
    if (!next) return;
    const exists = await db.tasks.where('[seriesId+dueDate]').equals([seriesId, next]).first();
    if (exists) return;
    const { id: _id, createdAt: _c, updatedAt: _u, completedAt: _ca, ...rest } = task;
    await createRecord('tasks', {
      ...rest,
      seriesId,
      dueDate: next,
      status: 'pending',
      checklist: task.checklist?.map((c) => ({ ...c, id: uuid(), done: false })),
    }, { log: false });
  });
}

export async function uncompleteTask(task: Task) {
  await updateRecord('tasks', task.id, { status: 'pending', completedAt: undefined });
}

/**
 * Genera los movimientos de gastos/ingresos recurrentes hasta hoy.
 * La plantilla es el registro con `recurrence`; las copias comparten seriesId y no se duplican.
 */
export async function materializeRecurringTransactions(): Promise<number> {
  const today = todayISO();
  const templates = (await db.transactions.toArray()).filter((t) => t.recurrence);
  let created = 0;
  for (const tpl of templates) {
    const seriesId = tpl.seriesId ?? tpl.id;
    if (!tpl.seriesId) await db.transactions.update(tpl.id, { seriesId });
    const exceptions = (tpl as Transaction & { exceptions?: string[] }).exceptions ?? [];
    const dates = occurrencesBetween(tpl.date, tpl.recurrence, tpl.date, today, exceptions, 400).filter((d) => d !== tpl.date);
    for (const date of dates) {
      const exists = await db.transactions.where('[seriesId+date]').equals([seriesId, date]).first();
      if (exists) continue;
      const { id: _i, createdAt: _c, updatedAt: _u, recurrence: _r, receiptIds: _rc, ...rest } = tpl;
      await createRecord('transactions', { ...rest, seriesId, date }, { log: false });
      created++;
    }
  }
  return created;
}

/** Al borrar una ocurrencia generada se anota como excepción en la plantilla para no regenerarla. */
export async function registerTransactionExceptions(rows: Transaction[]) {
  for (const r of rows) {
    if (!r.seriesId || r.recurrence || r.seriesId === r.id) continue;
    const tpl = await db.transactions.get(r.seriesId);
    if (!tpl) continue;
    const ex = new Set((tpl as Transaction & { exceptions?: string[] }).exceptions ?? []);
    ex.add(r.date);
    await db.transactions.update(tpl.id, { exceptions: [...ex] } as Partial<Transaction>);
  }
}

/** Marca como atrasadas (estado calculado) — utilidad de lectura. */
export function isOverdue(task: Task, today = todayISO()) {
  return task.status !== 'completed' && task.status !== 'archived' && !!task.dueDate && task.dueDate < today;
}
