import { addDays, addMonths, addWeeks, addYears, isAfter, isBefore, parseISO, format, getDay } from 'date-fns';
import type { Recurrence } from '@/types/entities';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** Avanza un paso según la regla. Para 'weekdays' devuelve el siguiente día de la semana marcado. */
export function stepRecurrence(from: Date, rule: Recurrence): Date {
  const n = Math.max(1, rule.interval ?? 1);
  switch (rule.freq) {
    case 'daily':
      return addDays(from, n);
    case 'weekly':
      return addWeeks(from, n);
    case 'monthly':
      return addMonths(from, n);
    case 'yearly':
      return addYears(from, n);
    case 'interval':
      return rule.intervalUnit === 'week' ? addWeeks(from, n) : rule.intervalUnit === 'month' ? addMonths(from, n) : addDays(from, n);
    case 'weekdays': {
      const days = rule.weekdays?.length ? rule.weekdays : [getDay(from)];
      let d = addDays(from, 1);
      for (let i = 0; i < 8; i++) {
        if (days.includes(getDay(d))) return d;
        d = addDays(d, 1);
      }
      return d;
    }
  }
}

/**
 * Para reglas mensuales/anuales se calcula siempre desde la fecha inicial
 * (evita que el 31 se convierta en 28 y se quede así).
 */
function nth(start: Date, rule: Recurrence, k: number): Date {
  const n = Math.max(1, rule.interval ?? 1);
  if (rule.freq === 'monthly' || (rule.freq === 'interval' && rule.intervalUnit === 'month')) return addMonths(start, n * k);
  if (rule.freq === 'yearly') return addYears(start, n * k);
  return start;
}

/** Siguiente fecha estrictamente posterior a `afterISO` para una serie que empezó en `startISO`. */
export function nextOccurrence(startISO: string, rule: Recurrence, afterISO: string = startISO): string | null {
  const list = occurrencesBetween(startISO, rule, afterISO, iso(addYears(parseISO(afterISO), 3)), [], 2);
  const next = list.find((d) => d > afterISO);
  if (!next) return null;
  if (rule.until && next > rule.until) return null;
  return next;
}

/** Todas las ocurrencias de una serie dentro de [rangeStart, rangeEnd] (fechas ISO incluidas). */
export function occurrencesBetween(startISO: string, rule: Recurrence | undefined, rangeStart: string, rangeEnd: string, exceptions: string[] = [], limit = 1000): string[] {
  if (!rule) return startISO >= rangeStart && startISO <= rangeEnd ? [startISO] : [];
  const start = parseISO(startISO);
  const end = parseISO(rule.until && rule.until < rangeEnd ? rule.until : rangeEnd);
  const out: string[] = [];
  const byIndex = rule.freq === 'monthly' || rule.freq === 'yearly' || (rule.freq === 'interval' && rule.intervalUnit === 'month');
  let current = start;
  // Si la regla es por días de la semana, la fecha inicial cuenta solo si coincide.
  if (rule.freq === 'weekdays' && rule.weekdays?.length && !rule.weekdays.includes(getDay(start))) current = stepRecurrence(start, rule);
  let k = 0;
  let guard = 0;
  while (!isAfter(current, end) && guard < 20000) {
    guard++;
    const d = iso(current);
    if (d >= rangeStart && !exceptions.includes(d)) {
      out.push(d);
      if (out.length >= limit) break;
    }
    k++;
    current = byIndex ? nth(start, rule, k) : stepRecurrence(current, rule);
    if (isBefore(current, start)) break;
  }
  return out;
}

export const WEEKDAY_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export function describeRecurrence(rule?: Recurrence): string {
  if (!rule) return 'No se repite';
  const n = rule.interval ?? 1;
  switch (rule.freq) {
    case 'daily':
      return n > 1 ? `Cada ${n} días` : 'Cada día';
    case 'weekly':
      return n > 1 ? `Cada ${n} semanas` : 'Cada semana';
    case 'monthly':
      return n > 1 ? `Cada ${n} meses` : 'Cada mes';
    case 'yearly':
      return n > 1 ? `Cada ${n} años` : 'Cada año';
    case 'weekdays': {
      const names = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
      const order = [1, 2, 3, 4, 5, 6, 0];
      return `Los ${order.filter((d) => rule.weekdays?.includes(d)).map((d) => names[d]).join(', ')}`;
    }
    case 'interval':
      return `Cada ${n} ${rule.intervalUnit === 'week' ? 'semanas' : rule.intervalUnit === 'month' ? 'meses' : 'días'}`;
  }
}
