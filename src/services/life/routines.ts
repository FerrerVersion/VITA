import { getDay, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { completeTask } from '@/services/recurring';
import { setHabitLog } from './habits';
import { logEvent } from '@/services/system/activityLog';
import { fireTrigger } from '@/services/automations/engine';
import { nowISO } from '@/utils/id';
import { todayISO } from '@/utils/dates';
import type { Routine, RoutineRun } from '@/types/v2';

export const STEP_KINDS = [
  { value: 'manual', label: 'Actividad' },
  { value: 'timer', label: 'Temporizador' },
  { value: 'checklist', label: 'Lista de comprobación' },
  { value: 'habit', label: 'Hábito' },
  { value: 'task', label: 'Tarea' },
];

export const isRoutineDay = (r: Routine, date = todayISO()) => !r.archived && !r.isTemplate && (!r.weekdays?.length || r.weekdays.includes(getDay(parseISO(date))));

export async function activeRun(routineId: string): Promise<RoutineRun | undefined> {
  return db.routineRuns.where('routineId').equals(routineId).filter((r) => r.status === 'running' || r.status === 'paused').first();
}

/** Inicia (o reanuda) la ejecución. La ejecución en curso se guarda: sobrevive a recargas. */
export async function startRoutine(r: Routine): Promise<string> {
  const existing = await activeRun(r.id);
  if (existing) {
    if (existing.status === 'paused') await updateRecord('routineRuns', existing.id, { status: 'running' });
    return existing.id;
  }
  const run = await createRecord('routineRuns', { routineId: r.id, date: todayISO(), status: 'running', startedAt: nowISO(), steps: {}, current: 0 } as Omit<RoutineRun, 'id' | 'createdAt' | 'updatedAt'>, { log: false });
  return run.id;
}

/**
 * Marca un paso. Si está vinculado a un hábito, se registra en ese hábito (un solo registro por día:
 * no se duplica aunque el hábito también se marque a mano). Si es una tarea, se completa en Tareas.
 */
export async function markStep(run: RoutineRun, r: Routine, stepId: string, state: 'done' | 'skipped') {
  const step = r.steps.find((s) => s.id === stepId);
  const steps = { ...run.steps, [stepId]: state };
  const idx = r.steps.findIndex((s) => s.id === stepId);
  await updateRecord('routineRuns', run.id, { steps, current: Math.min(r.steps.length, idx + 1) });
  if (state !== 'done' || !step) return;
  if (step.kind === 'habit' && step.habitId) {
    const h = await db.habits.get(step.habitId);
    if (h) await setHabitLog(h, run.date, { done: true, value: h.target ?? 1, source: 'routine' });
  }
  if (step.kind === 'task' && step.taskId) {
    const t = await db.tasks.get(step.taskId);
    if (t && t.status !== 'completed') await completeTask(t);
  }
}

export async function finishRoutine(run: RoutineRun, r: Routine, status: 'completed' | 'abandoned' = 'completed') {
  await updateRecord('routineRuns', run.id, { status, finishedAt: nowISO() });
  if (status === 'completed') {
    await logEvent({ table: 'routines', recordId: r.id, action: 'completed', title: r.name });
    fireTrigger('routine.completed', { table: 'routines', record: r as unknown as Record<string, unknown> });
  }
}

export const runDuration = (run: RoutineRun) => Math.round(((run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now()) - new Date(run.startedAt).getTime()) / 60000);
