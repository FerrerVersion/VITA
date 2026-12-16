import type { EntityDef } from '@/components/shared/types';
import { GOAL_CATEGORIES, GOAL_STATUS } from '@/constants/options';

export const goalDef: EntityDef = {
  key: 'goal',
  table: 'goals',
  singular: 'objetivo',
  newLabel: 'Nuevo objetivo',
  defaults: () => ({ status: 'active', progress: 0, priority: 'medium', autoProgress: true, checklist: [] }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Aprender italiano' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'goals', baseOptions: GOAL_CATEGORIES, half: true },
    { name: 'deadline', label: 'Fecha objetivo', type: 'date', half: true },
    { name: 'accountId', label: 'Cuenta', type: 'relation', relation: { table: 'accounts', label: (r) => r.name, filter: (r) => !r.archived }, advanced: true, half: true, hint: 'Cuenta económica relacionada' },
    { name: 'priority', label: 'Prioridad', type: 'priority' },
    { name: 'autoProgress', label: 'Progreso automático', type: 'boolean', placeholder: 'Calcular a partir de hitos y subobjetivos' },
    { name: 'progress', label: 'Progreso manual (%)', type: 'number', min: 0, max: 100, showIf: (v) => !v.autoProgress, suffix: '%' },
    { name: 'checklist', label: 'Subobjetivos', type: 'checklist', placeholder: 'Añadir subobjetivo' },
    { name: 'status', label: 'Estado', type: 'select', options: GOAL_STATUS, required: true, half: true, advanced: true },
    { name: 'tripId', label: 'Viaje relacionado', type: 'relation', relation: { table: 'trips', label: (r) => r.name }, half: true, advanced: true },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 1, advanced: true },
    { name: 'contactIds', label: 'Personas relacionadas', type: 'contacts', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v, original) => ({
    ...v,
    progress: Math.max(0, Math.min(100, Number(v.progress ?? 0))),
    completedAt: v.status === 'completed' ? (original?.completedAt ?? new Date().toISOString()) : undefined,
  }),
};

export const milestoneDef: EntityDef = {
  key: 'milestone',
  table: 'goalMilestones',
  singular: 'hito',
  newLabel: 'Nuevo hito',
  defaults: () => ({ done: 0 }),
  fields: [
    { name: 'title', label: 'Hito', type: 'text', required: true },
    { name: 'date', label: 'Fecha', type: 'date' },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ],
};
