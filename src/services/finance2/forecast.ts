import { addDays, format, parseISO, endOfMonth } from 'date-fns';
import { db } from '@/database/db';
import { occurrencesBetween } from '@/services/recurrence';
import { balancesByAccount, totalBalance } from '@/services/accounts';
import { budgetRange, budgetSpent, signedAmount } from '@/services/finance';
import { chargesBetween } from './subscriptions';
import { isLiability, upcomingInstallments } from './loans';
import { todayISO } from '@/utils/dates';
import type { Transaction } from '@/types/entities';

export type ForecastSource = 'recurring' | 'subscription' | 'loan' | 'bill' | 'budget';

export interface ForecastEvent {
  key: string;
  date: string;
  title: string;
  /** Importe con signo: positivo entra, negativo sale. */
  amount: number;
  source: ForecastSource;
  category?: string;
  accountId?: string;
  link?: string;
  /** Siempre estimado: nunca se guarda como movimiento. */
  estimated: true;
}

export const FORECAST_SOURCE_LABEL: Record<ForecastSource, string> = {
  recurring: 'Movimiento recurrente',
  subscription: 'Suscripción',
  loan: 'Cuota de préstamo',
  bill: 'Factura pendiente',
  budget: 'Presupuesto restante',
};

export const HORIZONS = [
  { value: '7', label: '7 días', days: 7 },
  { value: '30', label: '30 días', days: 30 },
  { value: '90', label: '3 meses', days: 91 },
  { value: '180', label: '6 meses', days: 182 },
  { value: '365', label: '12 meses', days: 365 },
];

/** Previsión de pagos y cobros futuros a partir de datos locales (desde mañana hasta `to`). */
export async function forecastEvents(from: string, to: string, opts: { includeBudgets?: boolean } = {}): Promise<ForecastEvent[]> {
  const [txs, subs, loans, payments, bills, budgets] = await Promise.all([
    db.transactions.toArray(), db.subscriptions.toArray(), db.loans.toArray(), db.loanPayments.toArray(), db.homeBills.toArray(), db.budgets.toArray(),
  ]);
  const out: ForecastEvent[] = [];
  const today = todayISO();
  // Las ocurrencias recurrentes hasta hoy ya son movimientos reales; los cobros de hoy aún pendientes sí se muestran.
  const start = from > today ? from : format(addDays(parseISO(today), 1), 'yyyy-MM-dd');
  const startPending = from > today ? from : today;
  // Movimientos recurrentes (las ocurrencias hasta hoy ya son reales).
  for (const t of txs) {
    if (!t.recurrence || t.subscriptionId || t.loanId) continue;
    const ex = (t as Transaction & { exceptions?: string[] }).exceptions ?? [];
    for (const d of occurrencesBetween(t.date, t.recurrence, start, to, ex)) {
      const amount = signedAmount(t);
      if (!amount) continue;
      out.push({ key: `rec:${t.id}:${d}`, date: d, title: t.title, amount, source: 'recurring', category: t.category, accountId: t.accountId, link: `/economia?open=${t.id}`, estimated: true });
    }
  }
  for (const s of subs) for (const d of chargesBetween(s, startPending, to)) out.push({ key: `sub:${s.id}:${d}`, date: d, title: s.name, amount: -s.amount, source: 'subscription', category: 'Suscripciones', accountId: s.accountId, link: `/economia/suscripciones?open=${s.id}`, estimated: true });
  for (const l of loans) {
    for (const i of upcomingInstallments(l, payments.filter((p) => p.loanId === l.id), to)) {
      if (i.date < startPending) continue;
      out.push({ key: `loan:${l.id}:${i.date}`, date: i.date, title: `Cuota · ${l.name}`, amount: isLiability(l) ? -i.amount : i.amount, source: 'loan', category: 'Préstamos', accountId: l.accountId, link: `/economia/prestamos/${l.id}`, estimated: true });
    }
  }
  for (const b of bills) {
    if (b.status !== 'pending' || b.date < startPending || b.date > to) continue;
    out.push({ key: `bill:${b.id}`, date: b.date, title: b.provider || 'Factura', amount: -b.amount, source: 'bill', category: 'Vivienda', accountId: b.accountId, link: `/viviendas/${b.homeId}`, estimated: true });
  }
  if (opts.includeBudgets) {
    const now = new Date();
    for (const b of budgets) {
      const r = budgetRange(b, now);
      if (r.to < start) continue;
      const remaining = b.amount - budgetSpent(b, txs, now);
      if (remaining <= 0) continue;
      const date = r.to > to ? to : r.to;
      out.push({ key: `bud:${b.id}:${r.key}`, date, title: `Presupuesto · ${b.name}`, amount: -remaining, source: 'budget', category: b.category, link: '/presupuestos', estimated: true });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Saldo previsto día a día partiendo del saldo real actual. */
export async function forecastBalance(currency: string, days: number, opts: { includeBudgets?: boolean } = {}) {
  const today = todayISO();
  const to = format(addDays(parseISO(today), days), 'yyyy-MM-dd');
  const [accounts, txs] = await Promise.all([db.accounts.toArray(), db.transactions.toArray()]);
  const included = new Set(accounts.filter((a) => !a.archived && a.includeInTotal && (a.currency ?? currency) === currency).map((a) => a.id));
  const start = totalBalance(accounts, balancesByAccount(accounts, txs), currency).total;
  const events = (await forecastEvents(today, to, opts)).filter((e) => !e.accountId || included.has(e.accountId));
  const series: { label: string; date: string; saldo: number }[] = [];
  let bal = start;
  const step = days > 120 ? 7 : 1;
  for (let i = 0; i <= days; i++) {
    const d = format(addDays(parseISO(today), i), 'yyyy-MM-dd');
    bal += events.filter((e) => e.date === d).reduce((a, e) => a + e.amount, 0);
    if (i % step === 0 || i === days) series.push({ label: format(parseISO(d), days > 60 ? 'd MMM' : 'd/M'), date: d, saldo: bal });
  }
  const income = events.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0);
  const expenses = events.filter((e) => e.amount < 0).reduce((a, e) => a - e.amount, 0);
  return { start, end: bal, income, expenses, events, series, to };
}

export const monthEnd = (iso: string) => format(endOfMonth(parseISO(iso)), 'yyyy-MM-dd');
