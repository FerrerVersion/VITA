import type { EntityDef } from '@/components/shared/types';
import { ACTIVITY_TYPES, MEALS, MOOD_OPTIONS, nutritionFor, sleepMinutes } from '@/services/life/health';
import { syncLinkedHabits } from '@/services/life/habits';
import { db } from '@/database/db';
import { toOptions } from '@/constants/options';
import { todayISO } from '@/utils/dates';

const now = () => new Date().toTimeString().slice(0, 5);
const base = (kind: string) => () => ({ kind, date: todayISO(), time: now() });
const sync = async (_id: string, v: Record<string, unknown>) => syncLinkedHabits(v.date as string);
const level = (name: string, label: string) => ({ name, label, type: 'select' as const, options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) })), half: true });

export const weightDef: EntityDef = {
  key: 'weight', table: 'healthLogs', singular: 'registro de peso', newLabel: 'Registrar peso y medidas', defaults: base('weight'),
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'weight', label: 'Peso', type: 'number', step: 0.1, suffix: 'kg', half: true },
    { name: 'bodyFat', label: 'Grasa corporal (introducida)', type: 'number', suffix: '%', half: true },
    { name: 'height', label: 'Altura', type: 'number', suffix: 'cm', half: true },
    { name: 'waist', label: 'Cintura', type: 'number', suffix: 'cm', half: true, advanced: true },
    { name: 'chest', label: 'Pecho', type: 'number', suffix: 'cm', half: true, advanced: true },
    { name: 'hips', label: 'Cadera', type: 'number', suffix: 'cm', half: true, advanced: true },
    { name: 'arms', label: 'Brazos', type: 'number', suffix: 'cm', half: true, advanced: true },
    { name: 'legs', label: 'Piernas', type: 'number', suffix: 'cm', half: true, advanced: true },
    { name: 'photoIds', label: 'Fotos de progreso', type: 'photos', max: 4, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const waterDef: EntityDef = {
  key: 'water', table: 'healthLogs', singular: 'registro de agua', newLabel: 'Registrar agua', defaults: () => ({ ...base('water')(), ml: 250 }), afterSave: sync,
  fields: [
    { name: 'ml', label: 'Cantidad', type: 'number', suffix: 'ml', required: true, min: 1, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'time', label: 'Hora', type: 'time', half: true },
  ],
};

export const sleepDef: EntityDef = {
  key: 'sleep', table: 'healthLogs', singular: 'registro de sueño', newLabel: 'Registrar sueño', defaults: () => ({ kind: 'sleep', date: todayISO(), bedTime: '23:30', wakeTime: '07:30', quality: '3' }), afterSave: sync,
  beforeSave: (v) => ({ ...v, sleepMinutes: sleepMinutes(v.bedTime as string, v.wakeTime as string), quality: v.quality ? Number(v.quality) : undefined }),
  fields: [
    { name: 'date', label: 'Día en que te levantas', type: 'date', required: true },
    { name: 'bedTime', label: 'Hora de acostarte', type: 'time', required: true, half: true },
    { name: 'wakeTime', label: 'Hora de levantarte', type: 'time', required: true, half: true, hint: 'Si es anterior a la de acostarte, se cuenta como noche' },
    { ...level('quality', 'Calidad percibida (1-5)') },
    { name: 'interruptions', label: 'Interrupciones', type: 'number', min: 0, half: true },
    { name: 'nap', label: 'Es una siesta', type: 'boolean' },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const activityDef: EntityDef = {
  key: 'activity', table: 'healthLogs', singular: 'actividad', newLabel: 'Registrar actividad', defaults: () => ({ ...base('activity')(), activityType: 'Caminar' }), afterSave: sync,
  fields: [
    { name: 'activityType', label: 'Tipo de actividad', type: 'select', options: toOptions(ACTIVITY_TYPES), half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'steps', label: 'Pasos', type: 'number', min: 0, half: true },
    { name: 'distanceKm', label: 'Distancia', type: 'number', suffix: 'km', half: true },
    { name: 'minutes', label: 'Duración', type: 'number', suffix: 'min', half: true },
    { name: 'calories', label: 'Calorías (introducidas)', type: 'number', suffix: 'kcal', half: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const moodDef: EntityDef = {
  key: 'mood', table: 'healthLogs', singular: 'estado de ánimo', newLabel: 'Registrar estado de ánimo', defaults: () => ({ ...base('mood')(), mood: '4', energy: '3', stress: '2', motivation: '3' }),
  beforeSave: (v) => ({ ...v, mood: Number(v.mood), energy: v.energy ? Number(v.energy) : undefined, stress: v.stress ? Number(v.stress) : undefined, motivation: v.motivation ? Number(v.motivation) : undefined }),
  fields: [
    { name: 'mood', label: '¿Cómo te sientes?', type: 'chips', options: MOOD_OPTIONS },
    { ...level('energy', 'Energía (1-5)') },
    { ...level('stress', 'Estrés percibido (1-5)') },
    { ...level('motivation', 'Motivación (1-5)') },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'activities', label: 'Actividades relacionadas', type: 'tags' },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ],
};

export const foodDef: EntityDef = {
  key: 'food', table: 'foods', singular: 'alimento', newLabel: 'Nuevo alimento',
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Avena' },
    { name: 'brand', label: 'Marca', type: 'text', half: true },
    { name: 'portion', label: 'Ración habitual', type: 'number', suffix: 'g', half: true },
    { name: 'kcal', label: 'Calorías por 100 g', type: 'number', suffix: 'kcal', half: true },
    { name: 'protein', label: 'Proteínas por 100 g', type: 'number', suffix: 'g', half: true },
    { name: 'carbs', label: 'Carbohidratos por 100 g', type: 'number', suffix: 'g', half: true },
    { name: 'fat', label: 'Grasas por 100 g', type: 'number', suffix: 'g', half: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const nutritionDef: EntityDef = {
  key: 'nutrition', table: 'healthLogs', singular: 'comida', newLabel: 'Registrar comida', defaults: () => ({ ...base('nutrition')(), meal: 'lunch' }),
  beforeSave: async (v) => {
    const out = { ...v };
    if (v.foodId) {
      const food = await db.foods.get(v.foodId as string);
      if (food) {
        out.foodName = out.foodName || food.name;
        const grams = (v.grams as number | undefined) ?? food.portion;
        if (grams) {
          out.grams = grams;
          const n = nutritionFor(food, grams);
          // Solo se rellenan los valores que no se han escrito a mano y que el alimento tiene.
          for (const k of ['kcal', 'protein', 'carbs', 'fat'] as const) if (out[k] === undefined && n[k] !== undefined) out[k] = n[k];
        }
      }
    }
    return out;
  },
  fields: [
    { name: 'meal', label: 'Comida', type: 'select', options: MEALS, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'foodId', label: 'Alimento de tu biblioteca', type: 'relation', relation: { table: 'foods', label: (r) => r.name }, half: true },
    { name: 'grams', label: 'Cantidad', type: 'number', suffix: 'g', half: true },
    { name: 'foodName', label: 'Descripción', type: 'text', placeholder: 'Si no está en tu biblioteca' },
    { name: 'kcal', label: 'Calorías', type: 'number', suffix: 'kcal', half: true, hint: 'Vacío = se calcula con el alimento' },
    { name: 'protein', label: 'Proteínas', type: 'number', suffix: 'g', half: true },
    { name: 'carbs', label: 'Carbohidratos', type: 'number', suffix: 'g', half: true },
    { name: 'fat', label: 'Grasas', type: 'number', suffix: 'g', half: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
