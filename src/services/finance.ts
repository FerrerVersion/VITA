import { format, parseISO, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfYear, endOfYear } from 'date-fns';
import type { Account, Budget, Settlement, Transaction } from '@/types/entities';
import { splitEqual, splitPercent } from '@/utils/money';

/** Identificador interno del usuario (perfil principal). El nombre visible sale del perfil. */
export const ME = 'me';

/** Movimientos que cuentan como ingreso o gasto. Transferencias, aportaciones, retiradas y ajustes no. */
export const isIncome = (t: Pick<Transaction, 'type'>) => t.type === 'income';
export const isExpense = (t: Pick<Transaction, 'type'>) => t.type === 'expense';

/** Importe que corresponde al usuario (en gastos compartidos solo su parte). */
export function myAmount(tx: Transaction): number {
  if (tx.type === 'expense' && tx.shared && tx.splits?.length) return tx.splits.find((s) => s.personId === ME)?.amount ?? 0;
  return tx.amount;
}

/** Efecto de un movimiento sobre el saldo de su cuenta, en céntimos con signo. */
export function signedAmount(t: Pick<Transaction, 'type' | 'amount' | 'flow'>): number {
  switch (t.type) {
    case 'income':
    case 'contribution':
      return t.amount;
    case 'expense':
    case 'withdrawal':
      return -t.amount;
    default:
      return t.flow === 'in' ? t.amount : -t.amount;
  }
}

/** ¿Cuenta el movimiento en el balance general? (excluye cuentas marcadas como «no incluir»). */
export function inGeneralBalance(t: Transaction, accounts: Map<string, Account>) {
  if (!t.accountId) return true;
  return accounts.get(t.accountId)?.includeInTotal !== 0;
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

/** Resumen personal: ingresos y gastos (en compartidos, solo tu parte). */
export function summarize(txs: Transaction[]): PeriodSummary {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += myAmount(t);
  }
  const balance = income - expense;
  return { income, expense, balance, savingsRate: income > 0 ? Math.round((balance / income) * 100) : 0 };
}

/** Resumen de cuentas: dinero que entra y sale de las cuentas como ingreso/gasto (importes completos). */
export function summarizeAccounts(txs: Transaction[]): PeriodSummary {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (!t.accountId) continue;
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += t.amount;
  }
  const balance = income - expense;
  return { income, expense, balance, savingsRate: income > 0 ? Math.round((balance / income) * 100) : 0 };
}

export function inRange(txs: Transaction[], from: string, to: string) {
  return txs.filter((t) => t.date >= from && t.date <= to);
}

export function byCategory(txs: Transaction[], type: 'expense' | 'income' = 'expense', full = false) {
  const map = new Map<string, number>();
  for (const t of txs) if (t.type === type) map.set(t.category, (map.get(t.category) ?? 0) + (type === 'expense' && !full ? myAmount(t) : t.amount));
  return [...map.entries()].map(([name, value]) => ({ name, value })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
}

/** Evolución de los últimos N meses (incluye meses sin movimientos con 0). */
export function monthlySeries(txs: Transaction[], months = 6, ref = new Date(), summarizer: (t: Transaction[]) => PeriodSummary = summarize) {
  const out: { key: string; label: string; income: number; expense: number; balance: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = subMonths(ref, i);
    const key = format(d, 'yyyy-MM');
    const s = summarizer(txs.filter((t) => monthKey(t.date) === key));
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

/** Reparte `total` según pesos enteros/decimales, con céntimos exactos (resto mayor). */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum || !weights.length) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map((r) => Math.floor(r));
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; rest > 0 && order.length; k = (k + 1) % order.length, rest--) out[order[k].i] += 1;
  return out;
}

/**
 * Quién ha pagado qué en un gasto compartido.
 * - Si se pagó desde una cuenta con varios titulares, cada titular aporta según su participación.
 * - Si no, pagó la persona indicada (o tú).
 */
export function expensePayers(t: Transaction, accounts: Map<string, Account>): Map<string, number> {
  const paid = new Map<string, number>();
  const acc = t.accountId ? accounts.get(t.accountId) : undefined;
  if (acc && acc.holders.length > 1) {
    const parts = allocate(t.amount, acc.holders.map((h) => h.share));
    acc.holders.forEach((h, i) => paid.set(h.personId, (paid.get(h.personId) ?? 0) + parts[i]));
  } else {
    paid.set(t.payerId ?? acc?.holders[0]?.personId ?? ME, t.amount);
  }
  return paid;
}

export interface Debt {
  fromId: string;
  toId: string;
  /** Cantidad pendiente (después de liquidaciones). */
  amount: number;
  /** Total generado por gastos y total ya liquidado entre estas dos personas. */
  generated: number;
  settled: number;
  expenseIds: string[];
  settlementIds: string[];
}

/**
 * Deudas entre personas a partir de los gastos compartidos y las liquidaciones.
 * Las deudas no son movimientos: el gasto se descuenta una sola vez de la cuenta usada.
 */
export function computeDebts(txs: Transaction[], settlements: Settlement[], accounts: Map<string, Account>): Debt[] {
  // net[a|b] > 0  ⇒  a debe a b
  const pairs = new Map<string, { a: string; b: string; net: number; generated: number; settled: number; expenseIds: Set<string>; settlementIds: Set<string> }>();
  const pair = (x: string, y: string) => {
    const [a, b] = x < y ? [x, y] : [y, x];
    const k = `${a}|${b}`;
    if (!pairs.has(k)) pairs.set(k, { a, b, net: 0, generated: 0, settled: 0, expenseIds: new Set(), settlementIds: new Set() });
    return pairs.get(k)!;
  };
  const owe = (from: string, to: string, amount: number) => {
    const p = pair(from, to);
    p.net += p.a === from ? amount : -amount;
    return p;
  };

  for (const t of txs) {
    if (t.type !== 'expense' || !t.shared || !t.splits?.length) continue;
    const paid = expensePayers(t, accounts);
    const people = new Set([...paid.keys(), ...t.splits.map((s) => s.personId)]);
    const net = new Map<string, number>();
    for (const p of people) net.set(p, (paid.get(p) ?? 0) - (t.splits.find((s) => s.personId === p)?.amount ?? 0));
    const creditors = [...net].filter(([, v]) => v > 0);
    const debtors = [...net].filter(([, v]) => v < 0);
    for (const [d, v] of debtors) {
      const parts = allocate(-v, creditors.map(([, c]) => c));
      creditors.forEach(([c], i) => {
        if (!parts[i]) return;
        const p = owe(d, c, parts[i]);
        p.generated += parts[i];
        p.expenseIds.add(t.id);
      });
    }
  }
  for (const s of settlements) {
    if (s.fromId === s.toId) continue;
    const p = owe(s.toId, s.fromId, s.amount); // pagar reduce lo que «from» debe a «to»
    p.settled += s.amount;
    p.settlementIds.add(s.id);
  }
  const out: Debt[] = [];
  for (const p of pairs.values()) {
    if (p.net === 0 && !p.settlementIds.size && !p.expenseIds.size) continue;
    out.push({
      fromId: p.net >= 0 ? p.a : p.b,
      toId: p.net >= 0 ? p.b : p.a,
      amount: Math.abs(p.net),
      generated: p.generated,
      settled: p.settled,
      expenseIds: [...p.expenseIds],
      settlementIds: [...p.settlementIds],
    });
  }
  return out.sort((x, y) => y.amount - x.amount);
}

/** Lo que debes tú y lo que te deben (solo deudas pendientes). */
export function myDebtPosition(debts: Debt[]) {
  let iOwe = 0;
  let owedToMe = 0;
  for (const d of debts) {
    if (!d.amount) continue;
    if (d.fromId === ME) iOwe += d.amount;
    if (d.toId === ME) owedToMe += d.amount;
  }
  return { iOwe, owedToMe };
}

/**
 * Saldos con cada contacto. Positivo: esa persona te debe dinero. Negativo: le debes tú.
 * (Compatibilidad: se calcula a partir de las deudas.)
 */
export function sharedBalances(txs: Transaction[], settlements: Settlement[], accounts = new Map<string, Account>()): Map<string, number> {
  const bal = new Map<string, number>();
  for (const d of computeDebts(txs, settlements, accounts)) {
    if (d.toId === ME) bal.set(d.fromId, (bal.get(d.fromId) ?? 0) + d.amount);
    else if (d.fromId === ME) bal.set(d.toId, (bal.get(d.toId) ?? 0) - d.amount);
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
    .filter((t) => !b.accountId || t.accountId === b.accountId)
    .filter((t) => {
      if (t.budgetId) return t.budgetId === b.id;
      if (b.type === 'trip') return !!b.tripId && t.tripId === b.tripId;
      if (b.type === 'category' || b.category) return t.category === b.category;
      if (b.type === 'activity') return !!t.planId;
      return b.type === 'monthly' || b.type === 'custom';
    })
    .reduce((a, t) => a + (b.accountId ? t.amount : myAmount(t)), 0);
}

export function monthLabel(key: string) {
  return format(parseISO(`${key}-01`), 'MMMM yyyy');
}
