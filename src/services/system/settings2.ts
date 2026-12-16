import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';

/**
 * Preferencias de VITA 2.0 guardadas en IndexedDB (tabla `settings`, clave `v2-settings`).
 * Se incluyen en las copias .vita junto al resto de ajustes.
 */
export interface V2Settings {
  /** Días que se conservan los elementos de la papelera (0 = indefinido). */
  trashDays: number;
  compactLists: boolean;
  /** Escala visual (1 = 100 %). */
  fontScale: number;
  quickActions: string[];
  /** Salud */
  waterGoalMl: number;
  waterQuick: number[];
  weightGoal?: number;
  heightCm?: number;
  stepsGoal: number;
  sleepGoalMin: number;
  kcalGoal?: number;
  proteinGoal?: number;
  carbsGoal?: number;
  fatGoal?: number;
  /** Economía */
  monthStartDay: number;
  forecastIncludeBudgets: boolean;
  /** Hábitos */
  habitView: 'today' | 'week' | 'month';
  /** Automatizaciones: última evaluación de activadores periódicos. */
  automationsLastTick?: string;
  /** Recuerdos destacados del informe anual, por año. */
  yearHighlights?: Record<string, string[]>;
  savedFilters?: Record<string, { name: string; value: Record<string, unknown> }[]>;
}

export const V2_KEY = 'v2-settings';

export const QUICK_ACTIONS: { key: string; label: string }[] = [
  { key: 'task', label: 'Tarea' },
  { key: 'shopping', label: 'Producto' },
  { key: 'event', label: 'Evento' },
  { key: 'expense', label: 'Gasto' },
  { key: 'income', label: 'Ingreso' },
  { key: 'transfer', label: 'Transferencia' },
  { key: 'note', label: 'Nota' },
  { key: 'plan', label: 'Plan' },
  { key: 'memory', label: 'Recuerdo' },
  { key: 'habit', label: 'Hábito' },
  { key: 'workout', label: 'Entrenamiento' },
  { key: 'journal', label: 'Entrada del diario' },
  { key: 'project', label: 'Proyecto' },
  { key: 'document', label: 'Documento' },
  { key: 'water', label: 'Vaso de agua' },
];

export const V2_DEFAULTS: V2Settings = {
  trashDays: 30,
  compactLists: false,
  fontScale: 1,
  quickActions: ['task', 'expense', 'shopping', 'event', 'note', 'habit', 'journal', 'plan'],
  waterGoalMl: 2000,
  waterQuick: [250, 330, 500],
  stepsGoal: 8000,
  sleepGoalMin: 480,
  monthStartDay: 1,
  forecastIncludeBudgets: false,
  habitView: 'today',
};

export function normalizeV2(raw: unknown): V2Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<V2Settings>;
  const out = { ...V2_DEFAULTS, ...r };
  if (![0, 7, 15, 30, 60, 90].includes(out.trashDays)) out.trashDays = 30;
  out.fontScale = Math.min(1.2, Math.max(0.9, Number(out.fontScale) || 1));
  out.monthStartDay = Math.min(28, Math.max(1, Math.round(Number(out.monthStartDay) || 1)));
  if (!Array.isArray(out.quickActions) || !out.quickActions.length) out.quickActions = V2_DEFAULTS.quickActions;
  out.quickActions = out.quickActions.filter((k) => QUICK_ACTIONS.some((q) => q.key === k));
  return out;
}

export async function getV2(): Promise<V2Settings> {
  const row = await db.settings.get(V2_KEY);
  return normalizeV2(row?.value);
}

export async function setV2(patch: Partial<V2Settings>) {
  const cur = await getV2();
  await db.settings.put({ key: V2_KEY, value: normalizeV2({ ...cur, ...patch }) });
}

export function useV2(): V2Settings {
  return useLiveQuery(async () => normalizeV2((await db.settings.get(V2_KEY))?.value), []) ?? V2_DEFAULTS;
}

/** Aplica la escala de texto a toda la interfaz (Tailwind usa rem). */
export function useApplyFontScale() {
  const { fontScale } = useV2();
  useEffect(() => {
    document.documentElement.style.fontSize = fontScale === 1 ? '' : `${Math.round(16 * fontScale * 10) / 10}px`;
  }, [fontScale]);
}
