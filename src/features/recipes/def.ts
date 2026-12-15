import type { EntityDef } from '@/components/shared/types';
import { DIFFICULTY, RECIPE_CATEGORIES } from '@/constants/options';

export const recipeDef: EntityDef = {
  key: 'recipe',
  table: 'recipes',
  singular: 'receta',
  newLabel: 'Nueva receta',
  favorite: true,
  defaults: () => ({ servings: 2, difficulty: 'easy', ingredients: [], steps: [], favorite: 0, rating: 0 }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Risotto de setas' },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', max: 6 },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'recipes', baseOptions: RECIPE_CATEGORIES, half: true },
    { name: 'difficulty', label: 'Dificultad', type: 'select', options: DIFFICULTY, required: true, half: true },
    { name: 'servings', label: 'Raciones', type: 'number', min: 1, required: true, half: true },
    { name: 'prepTime', label: 'Preparación', type: 'number', suffix: 'min', min: 0, half: true },
    { name: 'cookTime', label: 'Cocción', type: 'number', suffix: 'min', min: 0, half: true },
    { name: 'rating', label: 'Valoración', type: 'rating', half: true },
    { name: 'ingredients', label: 'Ingredientes', type: 'ingredients' },
    { name: 'steps', label: 'Instrucciones paso a paso', type: 'steps' },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({
    ...v,
    ingredients: ((v.ingredients as { name: string }[]) ?? []).filter((i) => i.name?.trim()),
    steps: ((v.steps as string[]) ?? []).filter((s) => s.trim()),
  }),
};
