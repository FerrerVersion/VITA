import { format, parseISO, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfYear, endOfYear } from 'date-fns';
import type { Budget, Settlement, Transaction } from '@/types/entities';
import { splitEqual, splitPercent } from '@/utils/money';

export const ME = 'me';

/** Importe que corresponde al usuario (en gastos compartidos solo su parte). */
export function myAmount(tx: Transaction): number {
  if (tx.type === 'expense' && tx.shared && tx.splits?.length) return tx.splits.find((s) => s.personId === ME)?.amount ?? 0;
  return tx.amount;
}

export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

export interface PeriodSummary {
  income: number;
  expense: number;
  balance: number;
  savingsRate: number;
}

export function summarize(txs: Transaction[]): PeriodSummary {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (t.type === 'income') income += t.amount;
    else expense += myAmount(t);
  }
  const balance = income - expense;
  return { income, expense, balance, savingsRate: income > 0 ? Math.round((balance / income) * 100) : 0 };
}

export function inRange(txs: Transaction[], from: string, to: string) {
  return txs.filter((t) => t.date >= from && t.date <= to);
}

export function byCategory(txs: Transaction[], type: 'expense' | 'income' = 'expense') {
  const map = new Map<string, number>();
  for (const t of txs) if (t.type === type) map.set(t.category, (map.get(t.category) ?? 0) + (type === 'expense' ? myAmount(t) : t.amount));
  return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

/** Evolución de los últimos N meses (incluye meses sin movimientos con 0). */
export function monthlySeries(txs: Transaction[], months = 6, ref = new Date()) {
  const out: { key: string; label: string; income: number; expense: number; balance: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = subMonths(ref, i);
    const key = format(d, 'yyyy-MM');
    const s = summarize(txs.filter((t) => monthKey(t.date) === key));
    out.push({ key, label: format(d, 'MMM'), income: s.income, expense: s.expense, balance: s.balance });
  }
  return out;
}

/** Calcula los repartos de un gasto compartido. */
export function computeSplits(total: number, mode: 'equal' | 'percent' | 'amount', people: { personId: string; value?: number }[]) {
  if (mode === 'equal') {
    const parts = splitEqual(total, people.length);
    return people.map((p, i) => ({ personId: p.personId, amount: parts[i] }));
  }
  if (mode === 'percent') {
    const parts = splitPercent(total, people.map((p) => p.value ?? 0));
    return people.map((p, i) => ({ personId: p.personId, amount: parts[i] }));
  }
  return people.map((p) => ({ personId: p.personId, amount: p.value ?? 0 }));
}

/**
 * Saldos con cada contacto. Positivo: esa persona te debe dinero. Negativo: le debes tú.
 */
export function sharedBalances(txs: Transaction[], settlements: Settlement[]): Map<string, number> {
  const bal = new Map<string, number>();
  const add = (id: string, v: number) => bal.set(id, (bal.get(id) ?? 0) + v);
  for (const t of txs) {
    if (t.type !== 'expense' || !t.shared || !t.splits?.length) continue;
    const payer = t.payerId ?? ME;
    if (payer === ME) {
      for (const s of t.splits) if (s.personId !== ME) add(s.personId, s.amount);
    } else {
      const mine = t.splits.find((s) => s.personId === ME)?.amount ?? 0;
      if (mine) add(payer, -mine);
    }
  }
  for (const s of settlements) {
    if (s.toId === ME && s.fromId !== ME) add(s.fromId, -s.amount);
    else if (s.fromId === ME && s.toId !== ME) add(s.toId, s.amount);
  }
  return bal;
}

/** Rango de fechas del periodo actual de un presupuesto. */
export function budgetRange(b: Budget, ref = new Date()): { from: string; to: string; key: string } {
  const f = (d: Date) => format(d, 'yyyy-MM-dd');
  switch (b.period) {
    case 'weekly':
      return { from: f(startOfWeek(ref, { weekStartsOn: 1 })), to: f(endOfWeek(ref, { weekStartsOn: 1 })), key: f(startOfWeek(ref, { weekStartsOn: 1 })) };
    case 'yearly':
      return { from: f(startOfYear(ref)), to: f(endOfYear(ref)), key: format(ref, 'yyyy') };
    case 'once':
      return { from: b.startDate ?? '0000-01-01', to: b.endDate ?? '9999-12-31', key: 'once' };
    default:
      return { from: f(startOfMonth(ref)), to: f(endOfMonth(ref)), key: format(ref, 'yyyy-MM') };
  }
}

/** Gasto imputable a un presupuesto en su periodo actual. */
export function budgetSpent(b: Budget, txs: Transaction[], ref = new Date()): number {
  const { from, to } = budgetRange(b, ref);
  return txs
    .filter((t) => t.type === 'expense' && t.date >= from && t.date <= to)
    .filter((t) => {
      if (t.budgetId) return t.budgetId === b.id;
      if (b.type === 'trip') return !!b.tripId && t.tripId === b.tripId;
      if (b.type === 'category' || b.category) return t.category === b.category;
      if (b.type === 'activity') return !!t.planId;
      return b.type === 'monthly' || b.type === 'custom';
    })
    .reduce((a, t) => a + myAmount(t), 0);
}

export function monthLabel(key: string) {
  return format(parseISO(`${key}-01`), 'MMMM yyyy');
}
