import type { EntityDef } from '@/components/shared/types';
import { TASK_CATEGORIES, TASK_STATUS } from '@/constants/options';

export const taskDef: EntityDef = {
  key: 'task',
  table: 'tasks',
  singular: 'tarea',
  newLabel: 'Nueva tarea',
  defaults: () => ({ priority: 'medium', status: 'pending', checklist: [] }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: '¿Qué hay que hacer?' },
    { name: 'dueDate', label: 'Fecha', type: 'date', half: true },
    { name: 'dueTime', label: 'Hora', type: 'time', half: true },
    { name: 'priority', label: 'Prioridad', type: 'priority' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'tasks', baseOptions: TASK_CATEGORIES, half: true },
    { name: 'assigneeId', label: 'Responsable', type: 'contact', placeholder: 'Sin asignar', half: true },
    { name: 'checklist', label: 'Subtareas', type: 'checklist', placeholder: 'Añadir subtarea' },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'status', label: 'Estado', type: 'select', options: TASK_STATUS, advanced: true, required: true, half: true },
    { name: 'reminder', label: 'Recordatorio', type: 'reminder', advanced: true, half: true },
    { name: 'recurrence', label: 'Repetición', type: 'recurrence', advanced: true },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 4, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v, original) => ({
    ...v,
    archived: v.status === 'archived' ? 1 : 0,
    completedAt: v.status === 'completed' ? (original?.completedAt ?? new Date().toISOString()) : undefined,
  }),
};
