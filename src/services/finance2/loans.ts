import { addMonths, format, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { getDefaultAccountId } from '@/services/accounts';
import { ME } from '@/services/finance';
import { todayISO } from '@/utils/dates';
import type { Loan, LoanPayment } from '@/types/v2';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

export const LOAN_KINDS = [
  { value: 'personal', label: 'Préstamo personal' },
  { value: 'vehicle', label: 'Financiación de vehículo' },
  { value: 'mortgage', label: 'Hipoteca' },
  { value: 'installments', label: 'Compra a plazos' },
  { value: 'borrowed', label: 'Dinero que me prestaron' },
  { value: 'lent', label: 'Dinero que presté' },
  { value: 'other', label: 'Otra financiación' },
];

/** Préstamos en los que yo debo (pasivo). «lent» es dinero que me deben (activo). */
export const isLiability = (l: Pick<Loan, 'kind'>) => l.kind !== 'lent';

/** Cuota del sistema francés en céntimos. rate = TIN anual en %. */
export function frenchPayment(principal: number, annualRate: number, months: number): number {
  if (months <= 0) return principal;
  const r = annualRate / 100 / 12;
  if (r === 0) return Math.round(principal / months);
  return Math.round((principal * r) / (1 - Math.pow(1 + r, -months)));
}

export interface ScheduleRow {
  n: number;
  date: string;
  payment: number;
  interest: number;
  principal: number;
  extra: number;
  balance: number;
  rate: number;
}

export interface Extra {
  /** Número de cuota tras la que se amortiza. */
  after: number;
  amount: number;
  strategy: 'term' | 'payment';
}

/**
 * Tabla de amortización (francés) con cambios de tipo y amortizaciones anticipadas.
 * - strategy 'term': se mantiene la cuota y se acorta el plazo.
 * - strategy 'payment': se mantiene el plazo y se recalcula la cuota.
 */
export function amortization(opts: { principal: number; rate: number; months: number; startDate: string; payment?: number; extras?: Extra[]; rateChanges?: { date: string; rate: number }[] }): ScheduleRow[] {
  const rows: ScheduleRow[] = [];
  let balance = opts.principal;
  let rate = opts.rate;
  let remaining = opts.months;
  let payment = opts.payment ?? frenchPayment(balance, rate, remaining);
  const changes = [...(opts.rateChanges ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const start = parseISO(opts.startDate);
  for (let n = 1; balance > 0 && n <= 1200; n++) {
    const date = iso(addMonths(start, n));
    const change = changes.filter((c) => c.date <= date).pop();
    if (change && change.rate !== rate) {
      rate = change.rate;
      payment = frenchPayment(balance, rate, remaining);
    }
    const interest = Math.round(balance * (rate / 100 / 12));
    let principalPart = Math.min(balance, payment - interest);
    if (remaining <= 1 || principalPart < 0) principalPart = balance; // última cuota: liquida el resto
    const pay = principalPart + interest;
    balance -= principalPart;
    remaining -= 1;
    let extra = 0;
    const ex = opts.extras?.filter((e) => e.after === n) ?? [];
    for (const e of ex) {
      const amt = Math.min(balance, e.amount);
      balance -= amt;
      extra += amt;
      if (balance > 0 && e.strategy === 'payment') payment = frenchPayment(balance, rate, remaining);
    }
    rows.push({ n, date, payment: pay, interest, principal: principalPart, extra, balance, rate });
  }
  return rows;
}

export function scheduleTotals(rows: ScheduleRow[]) {
  const interest = rows.reduce((a, r) => a + r.interest, 0);
  const paid = rows.reduce((a, r) => a + r.payment + r.extra, 0);
  return { interest, paid, months: rows.length };
}

/** Estado real a partir de los pagos registrados. */
export function loanStatus(loan: Loan, payments: LoanPayment[]) {
  const paidPrincipal = payments.reduce((a, p) => a + p.principal, 0);
  const paidInterest = payments.reduce((a, p) => a + p.interest, 0);
  const paidFees = payments.reduce((a, p) => a + (p.fees ?? 0), 0) + (loan.fees ?? 0);
  const outstanding = Math.max(0, loan.principal - paidPrincipal);
  const installments = payments.filter((p) => p.kind === 'installment').length;
  const remainingMonths = Math.max(0, loan.months - installments);
  const currentRate = [...(loan.rateChanges ?? [])].sort((a, b) => a.date.localeCompare(b.date)).filter((c) => c.date <= todayISO()).pop()?.rate ?? loan.rate;
  const payment = outstanding > 0 ? (loan.payment && installments === 0 ? loan.payment : frenchPayment(outstanding, currentRate, Math.max(1, remainingMonths))) : 0;
  const nextDate = outstanding > 0 ? iso(addMonths(parseISO(loan.startDate), installments + 1)) : undefined;
  return { paidPrincipal, paidInterest, paidFees, outstanding, installments, remainingMonths, payment, nextDate, currentRate, progress: loan.principal ? Math.round((paidPrincipal / loan.principal) * 100) : 0 };
}

/** Desglose de la siguiente cuota (intereses sobre el capital pendiente al tipo vigente). */
export function nextInstallment(loan: Loan, payments: LoanPayment[]) {
  const st = loanStatus(loan, payments);
  const interest = Math.round(st.outstanding * (st.currentRate / 100 / 12));
  const principal = Math.min(st.outstanding, Math.max(0, st.payment - interest));
  return { date: st.nextDate ?? todayISO(), interest, principal, total: principal + interest };
}

/** Cuotas previstas (para previsiones y calendario): no se guardan. */
export function upcomingInstallments(loan: Loan, payments: LoanPayment[], to: string): { date: string; amount: number; interest: number; principal: number }[] {
  if (loan.status === 'paid') return [];
  const st = loanStatus(loan, payments);
  if (!st.outstanding || !st.nextDate) return [];
  const rows = amortization({ principal: st.outstanding, rate: st.currentRate, months: Math.max(1, st.remainingMonths), startDate: iso(addMonths(parseISO(st.nextDate), -1)), rateChanges: loan.rateChanges });
  return rows.filter((r) => r.date <= to).map((r) => ({ date: r.date, amount: r.payment, interest: r.interest, principal: r.principal }));
}

/**
 * Registra un pago. Separa capital, intereses y comisiones:
 * - En un préstamo que debo: los intereses y comisiones son gasto; el capital es una retirada
 *   (baja el saldo pero no cuenta como gasto, porque reduce la deuda).
 * - En dinero que presté: el capital devuelto entra como aportación y los intereses como ingreso.
 */
export async function registerLoanPayment(loan: Loan, input: { date?: string; kind: LoanPayment['kind']; principal: number; interest: number; fees?: number; accountId?: string; strategy?: 'term' | 'payment'; note?: string }) {
  const date = input.date ?? todayISO();
  const accountId = input.accountId ?? loan.accountId ?? (await getDefaultAccountId());
  const liability = isLiability(loan);
  const common = { date, accountId, personId: loan.holderId ?? ME, loanId: loan.id, vehicleId: loan.vehicleId, homeId: loan.homeId };
  const txIds: string[] = [];
  if (input.principal > 0) {
    const t = await createRecord('transactions', { ...common, type: liability ? 'withdrawal' : 'contribution', title: `${liability ? 'Amortización' : 'Devolución'} · ${loan.name}`, amount: input.principal, category: 'Préstamos' });
    txIds.push(t.id);
  }
  const cost = input.interest + (input.fees ?? 0);
  if (cost > 0) {
    const t = await createRecord('transactions', { ...common, type: liability ? 'expense' : 'income', title: `Intereses${input.fees ? ' y comisiones' : ''} · ${loan.name}`, amount: cost, category: liability ? 'Intereses y comisiones' : 'Intereses' });
    txIds.push(t.id);
  }
  const p = await createRecord('loanPayments', { loanId: loan.id, date, kind: input.kind, principal: input.principal, interest: input.interest, fees: input.fees, strategy: input.strategy, transactionId: txIds[0], note: input.note });
  // Reducción de plazo: se acortan los meses restantes para mantener la cuota.
  if (input.kind === 'extra' && input.strategy === 'term') {
    const payments = await db.loanPayments.where('loanId').equals(loan.id).toArray();
    const st = loanStatus(loan, payments);
    if (st.outstanding > 0 && st.payment > 0) {
      const r = st.currentRate / 100 / 12;
      const n = r === 0 ? Math.ceil(st.outstanding / st.payment) : Math.ceil(-Math.log(1 - (r * st.outstanding) / st.payment) / Math.log(1 + r));
      if (Number.isFinite(n)) await updateRecord('loans', loan.id, { months: st.installments + n, payment: st.payment });
    }
  }
  const after = await db.loanPayments.where('loanId').equals(loan.id).toArray();
  if (loanStatus(loan, after).outstanding === 0) await updateRecord('loans', loan.id, { status: 'paid' });
  return p.id;
}
