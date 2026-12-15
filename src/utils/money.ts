import { usePrefs } from '@/hooks/usePrefs';

/** Convierte un texto/número en euros a céntimos enteros, sin errores de coma flotante. */
export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return Math.round(value * 100);
  const normalized = value.trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = Number(normalized);
  if (!Number.isFinite(n)) return 0;
  const negative = normalized.startsWith('-');
  const [int, dec = ''] = normalized.replace('-', '').split('.');
  const cents = Number(int || '0') * 100 + Number((dec + '00').slice(0, 2));
  return negative ? -cents : cents;
}

export function fromCents(cents: number | undefined | null): number {
  return (cents ?? 0) / 100;
}

/** Texto editable (p. ej. "12,50") a partir de céntimos. */
export function centsToInput(cents: number | undefined | null): string {
  if (cents === undefined || cents === null) return '';
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

export function formatMoney(cents: number | undefined | null, currency?: string, opts: { compact?: boolean; sign?: boolean } = {}): string {
  const cur = currency ?? usePrefs.getState().currency;
  const fmt = new Intl.NumberFormat(usePrefs.getState().locale, {
    style: 'currency',
    currency: cur,
    notation: opts.compact ? 'compact' : 'standard',
    maximumFractionDigits: opts.compact ? 1 : 2,
    signDisplay: opts.sign ? 'exceptZero' : 'auto',
  });
  return fmt.format((cents ?? 0) / 100);
}

/** Suma segura de céntimos. */
export const sumCents = (values: (number | undefined)[]) => values.reduce<number>((a, b) => a + (b ?? 0), 0);

/**
 * Reparte un importe entre N partes de forma exacta:
 * los céntimos sobrantes se asignan a las primeras partes.
 */
export function splitEqual(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.trunc(total / parts);
  const rest = total - base * parts;
  return Array.from({ length: parts }, (_, i) => base + (i < Math.abs(rest) ? Math.sign(rest) : 0));
}

/** Reparte por porcentajes (que deben sumar 100), corrigiendo el redondeo en la última parte. */
export function splitPercent(total: number, percents: number[]): number[] {
  const out = percents.map((p) => Math.round((total * p) / 100));
  const diff = total - out.reduce((a, b) => a + b, 0);
  if (out.length) out[out.length - 1] += diff;
  return out;
}
