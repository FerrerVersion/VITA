import type { Task } from '@/types/entities';
import type { Project, ProjectPhase } from '@/types/v2';

/** Columna del tablero derivada del estado de la tarea si no se ha movido a mano. */
export const boardOf = (t: Task): NonNullable<Task['board']> => (t.status === 'completed' ? 'done' : t.board && t.board !== 'done' ? t.board : t.status === 'in_progress' ? 'doing' : 'todo');

export const BOARD_COLUMNS = [
  { value: 'todo', label: 'Por hacer', color: '#7D8A99' },
  { value: 'doing', label: 'En curso', color: '#E5A94D' },
  { value: 'review', label: 'Revisión', color: '#8298C5' },
  { value: 'done', label: 'Hecho', color: '#36A269' },
] as const;

/** Progreso: el manual si existe; si no, tareas y fases/hitos completados. */
export function projectProgress(p: Project, tasks: Task[], phases: ProjectPhase[]): number {
  if (typeof p.progress === 'number') return Math.max(0, Math.min(100, p.progress));
  const items = tasks.length + phases.length;
  if (!items) return p.status === 'completed' ? 100 : 0;
  const done = tasks.filter((t) => t.status === 'completed').length + phases.filter((x) => x.done).length;
  return Math.round((done / items) * 100);
}

/** Una tarea está bloqueada si alguna de sus dependencias no está completada. */
export function blockedBy(t: Task, tasks: Task[]): Task[] {
  return (t.dependsOn ?? []).map((id) => tasks.find((x) => x.id === id)).filter((x): x is Task => !!x && x.status !== 'completed');
}
