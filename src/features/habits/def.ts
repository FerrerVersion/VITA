import type { EntityDef } from '@/components/shared/types';
import { HABIT_COLORS, HABIT_FREQUENCIES, HABIT_TYPES } from '@/services/life/habits';
import { todayISO } from '@/utils/dates';

export const HABIT_CATEGORIES = ['Salud', 'Deporte', 'Mente', 'Aprendizaje', 'Productividad', 'Hogar', 'Relaciones', 'Finanzas', 'Otros'];

export const habitDef: EntityDef = {
  key: 'habit',
  table: 'habits',
  singular: 'hábito',
  newLabel: 'Nuevo hábito',
  defaults: () => ({ type: 'check', frequency: 'daily', status: 'active', startDate: todayISO(), color: HABIT_COLORS[0], icon: '✅', category: 'Salud', timesPerWeek: 3, intervalDays: 2 }),
  beforeSave: (v) => ({
    ...v,
    target: v.type === 'quantity' || v.type === 'duration' ? v.target : undefined,
    weekdays: v.frequency === 'weekdays' ? v.weekdays : undefined,
  }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Beber agua' },
    { name: 'icon', label: 'Icono', type: 'emoji', half: true },
    { name: 'color', label: 'Color', type: 'color', half: true, options: HABIT_COLORS.map((c) => ({ value: c, label: c })) },
    { name: 'type', label: 'Tipo', type: 'select', options: HABIT_TYPES, required: true, half: true },
    { name: 'frequency', label: 'Frecuencia', type: 'select', options: HABIT_FREQUENCIES, required: true, half: true },
    { name: 'weekdays', label: 'Días', type: 'weekdays', showIf: (v) => v.frequency === 'weekdays' },
    { name: 'timesPerWeek', label: 'Veces por semana', type: 'number', min: 1, max: 7, half: true, showIf: (v) => v.frequency === 'timesPerWeek' },
    { name: 'intervalDays', label: 'Cada cuántos días', type: 'number', min: 1, half: true, showIf: (v) => v.frequency === 'interval' },
    { name: 'target', label: 'Objetivo diario', type: 'number', min: 0, half: true, showIf: (v) => v.type === 'quantity' || v.type === 'duration', hint: 'Cantidad o minutos por día' },
    { name: 'unit', label: 'Unidad', type: 'text', half: true, placeholder: 'ml, páginas, km…', showIf: (v) => v.type === 'quantity' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'habits', baseOptions: HABIT_CATEGORIES, half: true },
    { name: 'startDate', label: 'Fecha de inicio', type: 'date', required: true, half: true },
    { name: 'time', label: 'Horario', type: 'time', half: true, advanced: true },
    { name: 'reminder', label: 'Recordatorio', type: 'boolean', placeholder: 'Avisarme si no lo he hecho', advanced: true },
    {
      name: 'healthLink', label: 'Completar automáticamente con', type: 'select', advanced: true, half: true,
      options: [{ value: 'water', label: 'Agua registrada en Salud (ml)' }, { value: 'steps', label: 'Pasos registrados' }, { value: 'sleep', label: 'Minutos de sueño' }, { value: 'activity', label: 'Minutos de actividad' }, { value: 'workout', label: 'Entrenamientos terminados' }],
      hint: 'El registro del día se calcula desde Salud y Entrenamiento',
    },
    { name: 'goalId', label: 'Objetivo relacionado', type: 'relation', relation: { table: 'goals', label: (r) => r.title }, advanced: true, half: true },
    { name: 'status', label: 'Estado', type: 'select', options: [{ value: 'active', label: 'Activo' }, { value: 'paused', label: 'En pausa' }, { value: 'archived', label: 'Archivado' }], advanced: true, half: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
  ],
};
