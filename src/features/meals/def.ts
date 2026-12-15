import type { EntityDef } from '@/components/shared/types';
import { MEAL_SLOTS } from '@/constants/options';
import { todayISO } from '@/utils/dates';

export const mealDef: EntityDef = {
  key: 'meal',
  table: 'meals',
  singular: 'comida',
  newLabel: 'Añadir comida',
  defaults: () => ({ date: todayISO(), slot: 'lunch' }),
  fields: [
    { name: 'date', label: 'Día', type: 'date', required: true, half: true },
    { name: 'slot', label: 'Comida', type: 'select', options: MEAL_SLOTS, required: true, half: true },
    { name: 'recipeId', label: 'Receta', type: 'relation', relation: { table: 'recipes', label: (r) => r.title }, placeholder: 'Sin receta (texto libre)' },
    { name: 'title', label: 'Plato', type: 'text', placeholder: 'Ensalada y tortilla', showIf: (v) => !v.recipeId },
    { name: 'servings', label: 'Raciones', type: 'number', min: 1, half: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => {
    if (!v.recipeId && !v.title) throw new Error('Elige una receta o escribe el plato');
    return v;
  },
};
