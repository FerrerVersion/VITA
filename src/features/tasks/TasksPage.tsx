import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, CircleCheck, Plus, RotateCcw, ArchiveRestore } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { EntityList } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { setField } from '@/components/shared/actions';
import { toast } from '@/components/ui/Toast';
import { taskDef } from './def';
import { TaskRowContent } from './TaskRow';
import { completeTask, isOverdue } from '@/services/recurring';
import { PRIORITIES, PRIORITY_RANK, TASK_STATUS } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { todayISO, formatDate } from '@/utils/dates';
import { nowISO } from '@/utils/id';
import { cn } from '@/utils/cn';
import type { Task } from '@/types/entities';
import { usePeople } from '@/services/people';

type View = 'today' | 'upcoming' | 'pending' | 'overdue' | 'all' | 'completed' | 'archived';

const VIEWS: { value: View; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: 'upcoming', label: 'Próximas' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'overdue', label: 'Atrasadas' },
  { value: 'all', label: 'Todas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'archived', label: 'Archivadas' },
];

export default function TasksPage() {
  const meta = MODULE_BY_KEY.tasks;
  const [view, setView] = useState<View>('pending');
  const [group, setGroup] = useState<'none' | 'category' | 'assignee' | 'date'>('none');
  const all = useLiveQuery(() => db.tasks.toArray(), []);
  const contacts = useLiveQuery(() => db.contacts.toArray(), []) ?? [];
  const today = todayISO();

  const counts = useMemo(() => {
    const c: Record<View, number> = { today: 0, upcoming: 0, pending: 0, overdue: 0, all: 0, completed: 0, archived: 0 };
    for (const t of all ?? []) {
      const active = t.status !== 'completed' && t.status !== 'archived';
      if (t.status !== 'archived') c.all++;
      if (active) c.pending++;
      if (active && t.dueDate === today) c.today++;
      if (active && t.dueDate && t.dueDate > today) c.upcoming++;
      if (isOverdue(t, today)) c.overdue++;
      if (t.status === 'completed') c.completed++;
      if (t.status === 'archived') c.archived++;
    }
    return c;
  }, [all, today]);

  const items = useMemo(() => {
    if (!all) return undefined;
    return all.filter((t) => {
      const active = t.status !== 'completed' && t.status !== 'archived';
      switch (view) {
        case 'today':
          return t.status !== 'archived' && (t.dueDate === today || isOverdue(t, today));
        case 'upcoming':
          return active && !!t.dueDate && t.dueDate > today;
        case 'pending':
          return active;
        case 'overdue':
          return isOverdue(t, today);
        case 'completed':
          return t.status === 'completed';
        case 'archived':
          return t.status === 'archived';
        default:
          return t.status !== 'archived';
      }
    });
  }, [all, view, today]);

  const categories = [...new Set((all ?? []).map((t) => t.category).filter(Boolean))] as string[];
  const people = usePeople();
  const contactName = (id?: string) => (id === 'me' ? people.me.name : contacts.find((c) => c.id === id)?.name);

  return (
    <Page>
      <PageHeader title="Tareas" subtitle="Responsabilidades del hogar y del día a día" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(taskDef, view === 'today' ? { dueDate: today } : undefined)}>Nueva tarea</Button>} />
      <div className="scrollbar-none -mx-4 mb-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            onClick={() => setView(v.value)}
            className={cn('flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors', view === v.value ? 'bg-ink text-bg' : 'text-ink-2 hover:bg-surface-2', v.value === 'overdue' && counts.overdue > 0 && view !== v.value && 'text-danger')}
          >
            {v.label}
            {counts[v.value] > 0 && <span className={cn('rounded-full px-1.5 text-[11px] tabular', view === v.value ? 'bg-white/20' : 'bg-surface-2')}>{counts[v.value]}</span>}
          </button>
        ))}
      </div>
      <EntityList<Task>
        def={taskDef}
        items={items}
        search={(t) => [t.title, t.description, t.notes, t.category, ...(t.checklist?.map((c) => c.text) ?? [])]}
        filters={[
          { key: 'priority', label: 'Prioridad', options: PRIORITIES, get: (t) => t.priority },
          { key: 'category', label: 'Categoría', options: categories.map((c) => ({ value: c, label: c })), get: (t) => t.category },
          { key: 'assignee', label: 'Responsable', options: [{ value: 'me', label: people.me.name }, ...contacts.map((c) => ({ value: c.id, label: c.name }))], get: (t) => t.assigneeId },
          ...(view === 'all' ? [{ key: 'status', label: 'Estado', options: TASK_STATUS, get: (t: Task) => t.status }] : []),
        ]}
        sorts={[
          { key: 'smart', label: 'Inteligente', fn: (a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] },
          { key: 'date', label: 'Fecha', fn: (a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || (a.dueTime ?? '').localeCompare(b.dueTime ?? '') },
          { key: 'priority', label: 'Prioridad', fn: (a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] },
          { key: 'created', label: 'Más recientes', fn: (a, b) => b.createdAt.localeCompare(a.createdAt) },
          { key: 'completed', label: 'Completadas recientes', fn: (a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '') },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.title.localeCompare(b.title) },
        ]}
        groupBy={
          group === 'none'
            ? undefined
            : group === 'category'
              ? (t) => t.category ?? 'Sin categoría'
              : group === 'assignee'
                ? (t) => contactName(t.assigneeId) ?? 'Sin responsable'
                : (t) => (t.dueDate ? (isOverdue(t, today) ? 'Atrasadas' : formatDate(t.dueDate, 'relative')) : 'Sin fecha')
        }
        toolbarExtra={
          <Select aria-label="Agrupar" value={group} onChange={(e) => setGroup(e.target.value as typeof group)} className="h-10 w-auto text-sm" options={[{ value: 'none', label: 'Sin agrupar' }, { value: 'date', label: 'Por fecha' }, { value: 'category', label: 'Por categoría' }, { value: 'assignee', label: 'Por responsable' }]} />
        }
        renderRow={(t) => <TaskRowContent task={t} contact={contacts.find((c) => c.id === t.assigneeId)} />}
        extraActions={(t) => [
          t.status === 'archived'
            ? { label: 'Desarchivar', icon: ArchiveRestore, onSelect: () => setField('tasks', t.id, { status: 'pending', archived: 0 }) }
            : { label: 'Archivar', icon: Archive, onSelect: () => setField('tasks', t.id, { status: 'archived', archived: 1 }) },
          ...(t.status === 'pending' ? [{ label: 'Marcar en progreso', icon: RotateCcw, onSelect: () => setField('tasks', t.id, { status: 'in_progress' }) }] : []),
        ]}
        bulkActions={(ids) => [
          {
            label: 'Completar', icon: CircleCheck, onSelect: async () => {
              for (const t of (all ?? []).filter((x) => ids.includes(x.id) && x.status !== 'completed')) await completeTask(t);
              toast.success(`${ids.length} tareas completadas`);
            },
          },
          {
            label: 'Archivar', icon: Archive, onSelect: async () => {
              await db.tasks.where('id').anyOf(ids).modify({ status: 'archived', archived: 1, updatedAt: nowISO() });
              toast.success('Tareas archivadas');
            },
          },
        ]}
        empty={{ icon: CircleCheck, title: view === 'completed' ? 'Aún no has completado tareas' : 'Sin tareas por aquí', description: 'Crea tareas con fecha, prioridad, responsable, subtareas y repetición.', color: meta.color }}
      />
    </Page>
  );
}
