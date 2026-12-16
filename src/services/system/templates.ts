import { db } from '@/database/db';
import { createRecord } from '@/database/repositories/base';
import { todayISO } from '@/utils/dates';
import { uuid } from '@/utils/id';
import type { Template, TemplateKind } from '@/types/v2';

export const TEMPLATE_KIND_LABELS: Partial<Record<TemplateKind, string>> = {
  tasks: 'Lista de tareas', shoppingList: 'Lista de la compra', journal: 'Entrada del diario', trip: 'Viaje (equipaje y pendientes)', project: 'Proyecto', checklist: 'Checklist (nota)',
};
export const EDITABLE_KINDS: TemplateKind[] = ['tasks', 'shoppingList', 'journal', 'checklist'];

/** Las plantillas de listas guardan una línea por elemento. */
export const linesOf = (t: Pick<Template, 'data'>) => ((t.data.lines as string[] | undefined) ?? []).filter(Boolean);

export async function saveProjectTemplate(projectId: string, name: string) {
  const [p, phases, tasks] = await Promise.all([db.projects.get(projectId), db.projectPhases.where('projectId').equals(projectId).sortBy('order'), db.tasks.where('projectId').equals(projectId).toArray()]);
  if (!p) return;
  return createRecord('templates', {
    kind: 'project' as const, name, icon: p.icon,
    data: { category: p.category, color: p.color, icon: p.icon, description: p.description, phases: phases.map((x) => ({ title: x.title, kind: x.kind, tasks: tasks.filter((t) => t.phaseId === x.id).map((t) => t.title) })), looseTasks: tasks.filter((t) => !t.phaseId).map((t) => t.title) },
  });
}

/** Aplica una plantilla. Devuelve la ruta a la que conviene ir (si aplica). */
export async function applyTemplate(t: Template, opts: { tripId?: string; name?: string } = {}): Promise<{ count: number; link?: string }> {
  const lines = linesOf(t);
  switch (t.kind) {
    case 'tasks': {
      for (const title of lines) await createRecord('tasks', { title, status: 'pending', priority: 'medium' }, { log: false });
      return { count: lines.length, link: '/tareas' };
    }
    case 'shoppingList': {
      const list = await createRecord('shoppingLists', { name: opts.name ?? t.name, status: 'active', icon: '🛒', color: '#6E9E7A' });
      const { addToList } = await import('@/features/shopping/service');
      for (const name of lines) await addToList(list.id, { name });
      return { count: lines.length, link: `/compra/${list.id}` };
    }
    case 'checklist': {
      const n = await createRecord('notes', { title: opts.name ?? t.name, content: '', type: 'checklist', checklist: lines.map((text) => ({ id: uuid(), text, done: false })) });
      return { count: 1, link: `/notas?open=${n.id}` };
    }
    case 'journal': {
      const { newJournalEntry } = await import('@/features/journal/JournalPage');
      const id = await newJournalEntry(t.id);
      return { count: 1, link: `/diario/${id}` };
    }
    case 'trip': {
      if (!opts.tripId) return { count: 0 };
      const { applyTripTemplate } = await import('@/services/life/travel');
      return { count: await applyTripTemplate(t.id, opts.tripId), link: `/viajes/${opts.tripId}` };
    }
    case 'project': {
      const d = t.data as { category?: string; color?: string; icon?: string; description?: string; phases?: { title: string; kind: 'phase' | 'milestone'; tasks: string[] }[]; looseTasks?: string[] };
      const p = await createRecord('projects', { name: opts.name ?? t.name, status: 'planning', priority: 'medium', category: d.category, color: d.color, icon: d.icon, description: d.description, startDate: todayISO() });
      let n = 0;
      for (const [i, ph] of (d.phases ?? []).entries()) {
        const phase = await createRecord('projectPhases', { projectId: p.id, title: ph.title, kind: ph.kind, done: 0, order: i }, { log: false });
        for (const title of ph.tasks) {
          await createRecord('tasks', { title, status: 'pending', priority: 'medium', projectId: p.id, phaseId: phase.id }, { log: false });
          n++;
        }
      }
      for (const title of d.looseTasks ?? []) {
        await createRecord('tasks', { title, status: 'pending', priority: 'medium', projectId: p.id }, { log: false });
        n++;
      }
      return { count: n, link: `/proyectos/${p.id}` };
    }
    default:
      return { count: 0 };
  }
}
