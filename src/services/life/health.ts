import { db } from '@/database/db';
import { createRecord } from '@/database/repositories/base';
import { syncLinkedHabits } from './habits';
import { todayISO } from '@/utils/dates';
import type { Food, HealthLog } from '@/types/v2';

/** Minutos de sueño entre dos horas; si la de levantarse es menor, la sesión cruza la medianoche. */
export function sleepMinutes(bed?: string, wake?: string): number | undefined {
  if (!bed || !wake) return undefined;
  const [bh, bm] = bed.split(':').map(Number);
  const [wh, wm] = wake.split(':').map(Number);
  let diff = wh * 60 + wm - (bh * 60 + bm);
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export const formatMinutes = (m?: number) => (m === undefined ? '—' : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`);

/** Valores nutricionales de una cantidad a partir del alimento (por 100 g). Solo con datos del usuario. */
export function nutritionFor(food: Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat'>, grams: number) {
  const f = grams / 100;
  const r = (v?: number) => (v === undefined ? undefined : Math.round(v * f * 10) / 10);
  return { kcal: food.kcal === undefined ? undefined : Math.round(food.kcal * f), protein: r(food.protein), carbs: r(food.carbs), fat: r(food.fat) };
}

export async function addWater(ml: number, date = todayISO()) {
  await createRecord('healthLogs', { kind: 'water', date, ml, time: new Date().toTimeString().slice(0, 5) }, { log: false });
  await syncLinkedHabits(date);
}

export function dayTotals(logs: HealthLog[], date: string) {
  const d = logs.filter((l) => l.date === date);
  const sum = (k: keyof HealthLog, kind: HealthLog['kind']) => d.filter((l) => l.kind === kind).reduce((a, l) => a + (Number(l[k]) || 0), 0);
  const sleep = d.filter((l) => l.kind === 'sleep' && !l.nap);
  return {
    water: sum('ml', 'water'),
    steps: sum('steps', 'activity'),
    activityMin: sum('minutes', 'activity'),
    kcalIn: sum('kcal', 'nutrition'),
    protein: sum('protein', 'nutrition'),
    carbs: sum('carbs', 'nutrition'),
    fat: sum('fat', 'nutrition'),
    sleep: sleep.length ? sleep.reduce((a, l) => a + (l.sleepMinutes ?? 0), 0) : undefined,
    mood: d.filter((l) => l.kind === 'mood').at(-1)?.mood,
  };
}

export async function latestWeight() {
  const all = await db.healthLogs.where('kind').equals('weight').toArray();
  return all.filter((l) => l.weight).sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))[0];
}

export const MOOD_OPTIONS = [
  { value: '1', label: '😞 Muy mal' },
  { value: '2', label: '🙁 Mal' },
  { value: '3', label: '😐 Normal' },
  { value: '4', label: '🙂 Bien' },
  { value: '5', label: '😄 Muy bien' },
];
export const MOOD_EMOJI = ['', '😞', '🙁', '😐', '🙂', '😄'];
export const ACTIVITY_TYPES = ['Caminar', 'Correr', 'Bicicleta', 'Natación', 'Senderismo', 'Yoga', 'Baile', 'Deporte de equipo', 'Otro'];
export const MEALS = [
  { value: 'breakfast', label: 'Desayuno' },
  { value: 'lunch', label: 'Comida' },
  { value: 'snack', label: 'Merienda / tentempié' },
  { value: 'dinner', label: 'Cena' },
];
