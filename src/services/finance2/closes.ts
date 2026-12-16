import { addMonths, format, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { budgetSpent, byCategory, signedAmount, summarize } from '@/services/finance';
import { uuid, nowISO } from '@/utils/id';
import type { Account, Budget, Transaction } from '@/types/entities';

export interface MonthResult {
  month: string;
  opening: number;
  closing: number;
  income: number;
  expenses: number;
  internal: number;
  variation: number;
  savings: number;
  savingsRate: number;
  budgetsOk: { name: string; spent: number; limit: number }[];
  budgetsOver: { name: string; spent: number; limit: number }[];
  topCategories: { name: string; value: number }[];
  prev?: { income: number; expenses: number; savings: number };
  count: number;
}

const monthBounds = (month: string) => {
  const from = `${month}-01`;
  const to = format(addMonths(parseISO(from), 1), 'yyyy-MM-dd');
  return { from, to }; // to es exclusivo
};

/** Saldo de las cuentas incluidas en el balance general hasta una fecha (exclusiva). */
function balanceBefore(accounts: Account[], txs: Transaction[], before: string) {
  const included = accounts.filter((a) => !a.archived && a.includeInTotal);
  const ids = new Set(included.map((a) => a.id));
  const initial = included.reduce((s, a) => s + (a.openedAt && a.openedAt >= before ? 0 : a.initialBalance), 0);
  return initial + txs.filter((t) => t.date < before && !!t.accountId && ids.has(t.accountId)).reduce((s, t) => s + signedAmount(t), 0);
}

export function computeMonth(month: string, txs: Transaction[], accounts: Account[], budgets: Budget[]): MonthResult {
  const { from, to } = monthBounds(month);
  const monthTxs = txs.filter((t) => t.date >= from && t.date < to);
  const s = summarize(monthTxs);
  const opening = balanceBefore(accounts, txs, from);
  const closing = balanceBefore(accounts, txs, to);
  const internal = monthTxs.filter((t) => t.type === 'transfer' && t.flow === 'out').reduce((a, t) => a + t.amount, 0);
  const ref = parseISO(`${month}-15`);
  const budgetsRes = budgets.filter((b) => b.period === 'monthly' || !b.period).map((b) => ({ name: b.name, spent: budgetSpent(b, txs, ref), limit: b.amount }));
  const prevMonth = format(addMonths(parseISO(from), -1), 'yyyy-MM');
  const pb = monthBounds(prevMonth);
  const ps = summarize(txs.filter((t) => t.date >= pb.from && t.date < pb.to));
  return {
    month,
    opening,
    closing,
    income: s.income,
    expenses: s.expense,
    internal,
    variation: closing - opening,
    savings: s.income - s.expense,
    savingsRate: s.income ? Math.round(((s.income - s.expense) / s.income) * 100) : 0,
    budgetsOk: budgetsRes.filter((b) => b.spent <= b.limit),
    budgetsOver: budgetsRes.filter((b) => b.spent > b.limit),
    topCategories: byCategory(monthTxs).slice(0, 5),
    prev: { income: ps.income, expenses: ps.expense, savings: ps.income - ps.expense },
    count: monthTxs.length,
  };
}

/** Huella de los movimientos de un mes: si cambia, el cierre guardado ha quedado desactualizado. */
export function monthFingerprint(month: string, txs: Transaction[]): string {
  const { from, to } = monthBounds(month);
  const rows = txs.filter((t) => t.date >= from && t.date < to).map((t) => `${t.id}:${t.updatedAt}:${t.amount}`).sort();
  let h = 5381;
  for (const r of rows.join('|')) h = ((h << 5) + h + r.charCodeAt(0)) | 0;
  return `${rows.length}-${(h >>> 0).toString(36)}`;
}

export async function saveMonthlyClose(month: string) {
  const [txs, accounts, budgets] = await Promise.all([db.transactions.toArray(), db.accounts.toArray(), db.budgets.toArray()]);
  const data = computeMonth(month, txs, accounts, budgets);
  const fingerprint = monthFingerprint(month, txs);
  const existing = await db.monthlyCloses.where('month').equals(month).first();
  const now = nowISO();
  if (existing) await db.monthlyCloses.update(existing.id, { data: data as unknown as Record<string, unknown>, fingerprint, updatedAt: now });
  else await db.monthlyCloses.add({ id: uuid(), month, data: data as unknown as Record<string, unknown>, fingerprint, createdAt: now, updatedAt: now });
  return data;
}
