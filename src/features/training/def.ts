import { createElement } from 'react';
import type { EntityDef } from '@/components/shared/types';
import { EXERCISE_TYPES, MUSCLES } from '@/services/life/training';
import { PlannedExercisesEditor } from './PlannedEditor';
import type { PlannedExercise } from '@/types/v2';

export const exerciseDef: EntityDef = {
  key: 'exercise', table: 'exercises', singular: 'ejercicio', newLabel: 'Nuevo ejercicio', defaults: () => ({ muscle: 'chest', type: 'strength' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true },
    { name: 'muscle', label: 'Grupo muscular', type: 'select', options: MUSCLES, required: true, half: true },
    { name: 'type', label: 'Tipo', type: 'select', options: EXERCISE_TYPES, required: true, half: true },
    { name: 'equipment', label: 'Equipamiento', type: 'text', placeholder: 'Mancuernas, barra…' },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'photoIds', label: 'Foto', type: 'photos', max: 2, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const workoutTemplateDef: EntityDef = {
  key: 'workoutTemplate', table: 'workoutTemplates', singular: 'rutina de entrenamiento', newLabel: 'Nueva rutina de entrenamiento', defaults: () => ({ exercises: [], kind: 'Fuerza', color: '#D0834F' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Torso A' },
    { name: 'kind', label: 'Tipo', type: 'select', options: ['Fuerza', 'Cardio', 'En casa', 'Gimnasio', 'Por grupo muscular', 'Personalizada'].map((v) => ({ value: v, label: v })), half: true },
    { name: 'weekdays', label: 'Días de la semana', type: 'weekdays' },
    { name: 'exercises', label: 'Ejercicios (en orden)', type: 'custom', render: (v, set) => createElement(PlannedExercisesEditor, { value: v as PlannedExercise[], onChange: set }) },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
  ],
};
