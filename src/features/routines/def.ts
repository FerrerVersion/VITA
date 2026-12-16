import { createElement } from 'react';
import type { EntityDef } from '@/components/shared/types';
import { RoutineStepsEditor } from './StepsEditor';
import { HABIT_COLORS } from '@/services/life/habits';
import type { RoutineStep } from '@/types/v2';

export const routineDef: EntityDef = {
  key: 'routine',
  table: 'routines',
  singular: 'rutina',
  newLabel: 'Nueva rutina',
  defaults: () => ({ color: '#8A7FC5', icon: '🌅', steps: [], archived: 0, isTemplate: 0 }),
  beforeSave: (v) => {
    const steps = ((v.steps as RoutineStep[]) ?? []).filter((s) => s.title?.trim() || s.habitId || s.taskId);
    return { ...v, steps, estimatedMinutes: v.estimatedMinutes ?? (steps.reduce((a, s) => a + (s.minutes ?? 0), 0) || undefined), isTemplate: v.isTemplate ? 1 : 0 };
  },
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Rutina de mañana' },
    { name: 'icon', label: 'Icono', type: 'emoji', half: true },
    { name: 'color', label: 'Color', type: 'color', half: true, options: ['#8A7FC5', ...HABIT_COLORS].map((c) => ({ value: c, label: c })) },
    { name: 'time', label: 'Hora', type: 'time', half: true },
    { name: 'estimatedMinutes', label: 'Duración estimada (min)', type: 'number', min: 0, half: true, hint: 'Si la dejas vacía se suma la de los pasos' },
    { name: 'weekdays', label: 'Días (vacío = todos)', type: 'weekdays' },
    { name: 'steps', label: 'Pasos (en orden)', type: 'custom', render: (v, set) => createElement(RoutineStepsEditor, { value: v as RoutineStep[], onChange: set }) },
    { name: 'reminder', label: 'Recordatorio', type: 'boolean', placeholder: 'Avisarme a la hora indicada', advanced: true },
    { name: 'isTemplate', label: 'Guardar como plantilla', type: 'boolean', placeholder: 'No aparece en Mi día; sirve para crear rutinas nuevas', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
  ],
};
