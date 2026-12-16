import type { EntityDef } from '@/components/shared/types';
import { todayISO } from '@/utils/dates';

export const PROJECT_STATUS = [
  { value: 'idea', label: 'Idea', color: '#B488B8' },
  { value: 'pending', label: 'Pendiente', color: '#7D8A99' },
  { value: 'planning', label: 'En planificación', color: '#8298C5' },
  { value: 'in_progress', label: 'En progreso', color: '#E5A94D' },
  { value: 'paused', label: 'Pausado', color: '#A39E93' },
  { value: 'completed', label: 'Completado', color: '#36A269' },
  { value: 'cancelled', label: 'Cancelado', color: '#D65C5C' },
  { value: 'archived', label: 'Archivado', color: '#8C8C7A' },
];
export const PROJECT_CATEGORIES = ['Personal', 'Hogar', 'Reforma', 'Estudios', 'Trabajo', 'Creativo', 'Salud', 'Finanzas', 'Otros'];
export const PROJECT_COLORS = ['#5F7FB5', '#4F7063', '#8298C5', '#9A86C5', '#D07A8C', '#D08A5C', '#E5A94D', '#36A269', '#A07B5A'];

export const projectDef: EntityDef = {
  key: 'project', table: 'projects', singular: 'proyecto', newLabel: 'Nuevo proyecto',
  defaults: () => ({ status: 'planning', priority: 'medium', color: PROJECT_COLORS[0], icon: '🚀', startDate: todayISO(), category: 'Personal' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Reforma de la cocina' },
    { name: 'icon', label: 'Icono', type: 'emoji', half: true },
    { name: 'color', label: 'Color', type: 'color', half: true, options: PROJECT_COLORS.map((c) => ({ value: c, label: c })) },
    { name: 'status', label: 'Estado', type: 'select', options: PROJECT_STATUS, required: true, half: true },
    { name: 'priority', label: 'Prioridad', type: 'priority' },
    { name: 'startDate', label: 'Fecha de inicio', type: 'date', half: true },
    { name: 'deadline', label: 'Fecha límite', type: 'date', half: true },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'projects', baseOptions: PROJECT_CATEGORIES, half: true },
    { name: 'budget', label: 'Presupuesto', type: 'money', half: true },
    { name: 'description', label: 'Descripción', type: 'textarea' },
    { name: 'progress', label: 'Progreso manual (%)', type: 'number', min: 0, max: 100, half: true, advanced: true, hint: 'Vacío = se calcula con tareas y fases' },
    { name: 'contactIds', label: 'Personas relacionadas', type: 'contacts', advanced: true },
    { name: 'goalId', label: 'Objetivo', type: 'relation', relation: { table: 'goals', label: (r) => r.title }, advanced: true, half: true },
    { name: 'savingsId', label: 'Hucha', type: 'relation', relation: { table: 'savings', label: (r) => r.name }, advanced: true, half: true },
    { name: 'budgetId', label: 'Presupuesto de Economía', type: 'relation', relation: { table: 'budgets', label: (r) => r.name }, advanced: true, half: true },
    { name: 'homeId', label: 'Vivienda (reformas)', type: 'relation', relation: { table: 'homes', label: (r) => r.name }, advanced: true, half: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', max: 6, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const phaseDef: EntityDef = {
  key: 'phase', table: 'projectPhases', singular: 'fase', newLabel: 'Nueva fase o hito', defaults: () => ({ kind: 'phase', done: 0 }),
  beforeSave: (v) => ({ ...v, done: v.done ? 1 : 0 }),
  fields: [
    { name: 'kind', label: 'Tipo', type: 'select', options: [{ value: 'phase', label: 'Fase' }, { value: 'milestone', label: 'Hito' }], required: true, half: true },
    { name: 'title', label: 'Nombre', type: 'text', required: true },
    { name: 'startDate', label: 'Inicio', type: 'date', half: true, showIf: (v) => v.kind === 'phase' },
    { name: 'dueDate', label: 'Fecha', type: 'date', half: true },
    { name: 'done', label: 'Completada', type: 'boolean' },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
  ],
};
