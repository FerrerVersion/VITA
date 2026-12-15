import {
  addDays,
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  isValid,
  parseISO,
  setYear,
  startOfDay,
  getYear,
  isBefore,
} from 'date-fns';
import { es } from 'date-fns/locale';
import { usePrefs } from '@/hooks/usePrefs';

export const locale = es;

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function toISODate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function parseDate(iso?: string | null): Date | null {
  if (!iso) return null;
  const d = parseISO(iso);
  return isValid(d) ? d : null;
}

export function fmt(d: Date | string | undefined | null, pattern: string): string {
  const date = typeof d === 'string' ? parseDate(d) : d;
  if (!date) return '';
  return format(date, pattern, { locale: es });
}

/** Fecha corta según preferencias del usuario. */
export function formatDate(d: Date | string | undefined | null, style: 'short' | 'long' | 'relative' = 'short'): string {
  const date = typeof d === 'string' ? parseDate(d) : d;
  if (!date) return '';
  if (style === 'relative') {
    const diff = differenceInCalendarDays(date, new Date());
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Mañana';
    if (diff === -1) return 'Ayer';
    if (diff > 1 && diff < 7) return capitalize(format(date, 'EEEE', { locale: es }));
  }
  if (style === 'long') return format(date, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es });
  const pref = usePrefs.getState().dateFormat;
  const pattern = pref === 'iso' ? 'yyyy-MM-dd' : pref === 'us' ? 'MM/dd/yyyy' : pref === 'short' ? 'd MMM yyyy' : 'dd/MM/yyyy';
  return format(date, pattern, { locale: es });
}

export function formatTime(t?: string): string {
  if (!t) return '';
  if (usePrefs.getState().timeFormat === '24h') return t;
  const [h, m] = t.split(':').map(Number);
  const suffix = h >= 12 ? 'p. m.' : 'a. m.';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function daysUntil(iso?: string): number | null {
  const d = parseDate(iso);
  if (!d) return null;
  return differenceInCalendarDays(d, startOfDay(new Date()));
}

/** Próxima ocurrencia anual (cumpleaños, aniversarios) a partir de hoy. */
export function nextAnnual(iso: string, from: Date = new Date()): Date {
  const d = parseDate(iso)!;
  const today = startOfDay(from);
  let next = setYear(d, getYear(today));
  if (isBefore(next, today)) next = setYear(d, getYear(today) + 1);
  return next;
}

/** Años cumplidos en la próxima ocurrencia anual. */
export function yearsAt(iso: string, at: Date): number {
  const d = parseDate(iso)!;
  return getYear(at) - getYear(d);
}

export function relativeFromNow(iso: string): string {
  const d = parseDate(iso) ?? new Date(iso);
  return formatDistanceToNowStrict(d, { locale: es, addSuffix: true });
}

export function countdownLabel(days: number | null): string {
  if (days === null) return '';
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  if (days === -1) return 'Ayer';
  if (days > 0) return `En ${days} días`;
  return `Hace ${-days} días`;
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 6) return 'Buenas noches';
  if (h < 13) return 'Buenos días';
  if (h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

export { addDays };
