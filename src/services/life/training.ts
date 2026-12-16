import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { logEvent } from '@/services/system/activityLog';
import { syncLinkedHabits } from './habits';
import { uuid, nowISO } from '@/utils/id';
import { todayISO } from '@/utils/dates';
import type { Exercise, SessionExercise, WorkoutSession, WorkoutTemplate } from '@/types/v2';

export const MUSCLES = [
  { value: 'chest', label: 'Pecho' }, { value: 'back', label: 'Espalda' }, { value: 'shoulders', label: 'Hombros' }, { value: 'biceps', label: 'Bíceps' },
  { value: 'triceps', label: 'Tríceps' }, { value: 'quads', label: 'Cuádriceps' }, { value: 'hamstrings', label: 'Isquiotibiales' }, { value: 'glutes', label: 'Glúteos' },
  { value: 'calves', label: 'Gemelos' }, { value: 'abs', label: 'Abdomen' }, { value: 'fullbody', label: 'Cuerpo completo' }, { value: 'cardio', label: 'Cardio' },
];
export const EXERCISE_TYPES = [
  { value: 'strength', label: 'Fuerza' }, { value: 'bodyweight', label: 'Peso corporal' }, { value: 'cardio', label: 'Cardio' }, { value: 'mobility', label: 'Movilidad' },
];

/** Biblioteca inicial opcional: solo se crea si el usuario la pide. */
export const STARTER_EXERCISES: Pick<Exercise, 'name' | 'muscle' | 'type' | 'equipment'>[] = [
  { name: 'Press de banca', muscle: 'chest', type: 'strength', equipment: 'Barra' },
  { name: 'Flexiones', muscle: 'chest', type: 'bodyweight' },
  { name: 'Dominadas', muscle: 'back', type: 'bodyweight', equipment: 'Barra fija' },
  { name: 'Remo con barra', muscle: 'back', type: 'strength', equipment: 'Barra' },
  { name: 'Press militar', muscle: 'shoulders', type: 'strength', equipment: 'Barra' },
  { name: 'Elevaciones laterales', muscle: 'shoulders', type: 'strength', equipment: 'Mancuernas' },
  { name: 'Curl de bíceps', muscle: 'biceps', type: 'strength', equipment: 'Mancuernas' },
  { name: 'Fondos', muscle: 'triceps', type: 'bodyweight' },
  { name: 'Sentadilla', muscle: 'quads', type: 'strength', equipment: 'Barra' },
  { name: 'Peso muerto rumano', muscle: 'hamstrings', type: 'strength', equipment: 'Barra' },
  { name: 'Hip thrust', muscle: 'glutes', type: 'strength', equipment: 'Barra' },
  { name: 'Elevación de gemelos', muscle: 'calves', type: 'strength' },
  { name: 'Plancha', muscle: 'abs', type: 'bodyweight' },
  { name: 'Burpees', muscle: 'fullbody', type: 'bodyweight' },
  { name: 'Carrera', muscle: 'cardio', type: 'cardio' },
  { name: 'Bicicleta estática', muscle: 'cardio', type: 'cardio', equipment: 'Bicicleta' },
];

export async function addStarterExercises() {
  const existing = new Set((await db.exercises.toArray()).map((e) => e.name.toLowerCase()));
  let n = 0;
  for (const e of STARTER_EXERCISES) if (!existing.has(e.name.toLowerCase())) {
      await createRecord('exercises', e, { log: false });
      n++;
    }
  return n;
}

export async function activeSession(): Promise<WorkoutSession | undefined> {
  return db.workoutSessions.where('status').equals('active').first();
}

/** Inicia una sesión (desde una rutina o vacía). Solo puede haber una en curso. */
export async function startSession(template?: WorkoutTemplate): Promise<string> {
  const current = await activeSession();
  if (current) return current.id;
  const exercises: SessionExercise[] = (template?.exercises ?? []).map((p) => ({
    id: uuid(),
    exerciseId: p.exerciseId,
    restSec: p.restSec ?? 90,
    sets: Array.from({ length: Math.max(1, p.sets ?? 1) }, () => ({ id: uuid(), reps: p.reps, weight: p.weight, minutes: p.minutes, distanceKm: p.distanceKm, done: false })),
  }));
  const s = await createRecord('workoutSessions', { templateId: template?.id, name: template?.name ?? 'Entrenamiento libre', date: todayISO(), status: 'active', startedAt: nowISO(), exercises } as Omit<WorkoutSession, 'id' | 'createdAt' | 'updatedAt'>, { log: false });
  return s.id;
}

export async function finishSession(s: WorkoutSession, patch: Partial<WorkoutSession> = {}) {
  // Las series sin marcar no cuentan: se eliminan para no falsear estadísticas.
  const exercises = s.exercises.map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) })).filter((e) => e.sets.length);
  await updateRecord('workoutSessions', s.id, { ...patch, exercises, status: 'finished', finishedAt: nowISO() });
  await logEvent({ table: 'workoutSessions', recordId: s.id, action: 'completed', title: s.name, link: `/entrenamiento/sesion/${s.id}` });
  await syncLinkedHabits(s.date);
}

export async function saveSessionAsTemplate(s: WorkoutSession, name?: string) {
  return createRecord('workoutTemplates', {
    name: name ?? s.name,
    exercises: s.exercises.map((e) => ({ id: uuid(), exerciseId: e.exerciseId, sets: e.sets.length, reps: e.sets[0]?.reps, weight: e.sets[0]?.weight, restSec: e.restSec, minutes: e.sets[0]?.minutes, distanceKm: e.sets[0]?.distanceKm })),
  });
}

/** Volumen de fuerza (kg × repeticiones). Las series de cardio no suman volumen: no se mezclan métricas. */
export const setVolume = (s: { reps?: number; weight?: number; done: boolean }) => (s.done && s.reps && s.weight ? s.reps * s.weight : 0);
export const sessionVolume = (s: WorkoutSession) => s.exercises.reduce((a, e) => a + e.sets.reduce((b, x) => b + setVolume(x), 0), 0);

/** Últimos valores registrados de un ejercicio (para mostrar «la vez anterior»). */
export function previousFor(exerciseId: string, sessions: WorkoutSession[], excludeId?: string) {
  const prev = sessions.filter((s) => s.status === 'finished' && s.id !== excludeId && s.exercises.some((e) => e.exerciseId === exerciseId)).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  return prev ? { date: prev.date, sets: prev.exercises.find((e) => e.exerciseId === exerciseId)!.sets } : undefined;
}

/** Récords personales por ejercicio: peso máximo, repeticiones máximas y mejor volumen de una serie. */
export function personalRecords(sessions: WorkoutSession[]) {
  const pr = new Map<string, { maxWeight: number; maxReps: number; bestSet: number; date: string }>();
  for (const s of sessions.filter((x) => x.status === 'finished'))
    for (const e of s.exercises)
      for (const set of e.sets) {
        if (!set.done) continue;
        const cur = pr.get(e.exerciseId) ?? { maxWeight: 0, maxReps: 0, bestSet: 0, date: s.date };
        if ((set.weight ?? 0) > cur.maxWeight) Object.assign(cur, { maxWeight: set.weight ?? 0, date: s.date });
        cur.maxReps = Math.max(cur.maxReps, set.reps ?? 0);
        cur.bestSet = Math.max(cur.bestSet, setVolume(set));
        pr.set(e.exerciseId, cur);
      }
  return pr;
}
