import type { Goal, GoalMilestone } from '@/types/entities';

/** Progreso de un objetivo: automático (hitos + subobjetivos) o manual. */
export function goalProgress(goal: Goal, milestones: GoalMilestone[] = []): number {
  if (goal.status === 'completed') return 100;
  if (!goal.autoProgress) return Math.max(0, Math.min(100, goal.progress ?? 0));
  const own = milestones.filter((m) => m.goalId === goal.id);
  const total = own.length + (goal.checklist?.length ?? 0);
  if (!total) return Math.max(0, Math.min(100, goal.progress ?? 0));
  const done = own.filter((m) => m.done).length + (goal.checklist?.filter((c) => c.done).length ?? 0);
  return Math.round((done / total) * 100);
}
