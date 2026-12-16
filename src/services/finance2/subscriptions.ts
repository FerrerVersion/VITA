import { addDays, addMonths, addWeeks, addYears, differenceInCalendarMonths, format, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { getDefaultAccountId } from '@/services/accounts';
import { ME } from '@/services/finance';
import { uuid, nowISO } from '@/utils/id';
import { todayISO } from '@/utils/dates';
import type { BillingPeriod, Subscription, SubscriptionEvent } from '@/types/v2';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

export const BILLING_PERIODS: { value: BillingPeriod; label: string; months: number }[] = [
  { value: 'weekly', label: 'Semanal', months: 12 / 52 },
  { value: 'monthly', label: 'Mensual', months: 1 },
  { value: 'quarterly', label: 'Trimestral', months: 3 },
  { value: 'semiannual', label: 'Semestral', months: 6 },
  { value: 'yearly', label: 'Anual', months: 12 },
  { value: 'custom', label: 'Personalizada', months: 1 },
];

export const SUBSCRIPTION_STATUS = [
  { value: 'active', label: 'Activa', color: '#36A269' },
  { value: 'trial', label: 'Periodo de prueba', color: '#5F95B5' },
  { value: 'renewal', label: 'Pendiente de renovación', color: '#E5A94D' },
  { value: 'paused', label: 'Pausada', color: '#7D8A99' },
  { value: 'cancelled', label: 'Cancelada', color: '#D65C5C' },
  { value: 'finished', label: 'Finalizada', color: '#8C8C7A' },
];

export const SUBSCRIPTION_CATEGORIES = ['Entretenimiento', 'Música', 'Vídeo', 'Gimnasio', 'Internet', 'Telefonía', 'Software', 'Servicios digitales', 'Noticias', 'Seguros', 'Otros'];

/** Estados en los que la suscripción genera cobros. */
export const isCharging = (s: Pick<Subscription, 'status' | 'archived'>) => !s.archived && (s.status === 'active' || s.status === 'trial' || s.status === 'renewal');

export function nextPeriodDate(from: string, period: BillingPeriod, customDays = 30): string {
  const d = parseISO(from);
  switch (period) {
    case 'weekly':
      return iso(addWeeks(d, 1));
    case 'monthly':
      return iso(addMonths(d, 1));
    case 'quarterly':
      return iso(addMonths(d, 3));
    case 'semiannual':
      return iso(addMonths(d, 6));
    case 'yearly':
      return iso(addYears(d, 1));
    case 'custom':
      return iso(addDays(d, Math.max(1, customDays)));
  }
}

/** Coste mensual equivalente en céntimos (redondeado). */
export function monthlyEquivalent(s: Pick<Subscription, 'amount' | 'period' | 'customDays'>): number {
  if (s.period === 'custom') return Math.round((s.amount * 30.4375) / Math.max(1, s.customDays ?? 30));
  if (s.period === 'weekly') return Math.round((s.amount * 52) / 12);
  const m = BILLING_PERIODS.find((p) => p.value === s.period)?.months ?? 1;
  return Math.round(s.amount / m);
}

export const yearlyEquivalent = (s: Pick<Subscription, 'amount' | 'period' | 'customDays'>) => monthlyEquivalent(s) * 12;

/** Cobros previstos entre dos fechas (incluidas). Durante el periodo de prueba no se cobra. */
export function chargesBetween(s: Subscription, from: string, to: string): string[] {
  if (!isCharging(s) || !s.nextCharge) return [];
  const out: string[] = [];
  let d = s.nextCharge;
  let guard = 0;
  while (d <= to && guard++ < 500) {
    if (d >= from && !(s.status === 'trial' && s.trialUntil && d <= s.trialUntil) && !(s.cancelDate && d > s.cancelDate)) out.push(d);
    d = nextPeriodDate(d, s.period, s.customDays);
  }
  return out;
}

/** Ahorro estimado desde la cancelación (cuota mensual equivalente × meses transcurridos). */
export function savedSinceCancel(s: Subscription, today = todayISO()): number {
  if (s.status !== 'cancelled' || !s.cancelDate) return 0;
  const months = Math.max(0, differenceInCalendarMonths(parseISO(today), parseISO(s.cancelDate)));
  return months * monthlyEquivalent(s);
}

async function addEvent(e: Omit<SubscriptionEvent, 'id' | 'createdAt'>) {
  await db.subscriptionEvents.add({ ...e, id: uuid(), createdAt: nowISO() });
}

/**
 * Registra un cobro: crea el gasto en la cuenta de pago (vinculado por subscriptionId para no duplicarlo)
 * y avanza la fecha del próximo cobro.
 */
export async function registerSubscriptionPayment(s: Subscription, opts: { date?: string; amount?: number; accountId?: string } = {}) {
  const date = opts.date ?? s.nextCharge ?? todayISO();
  const amount = opts.amount ?? s.amount;
  const accountId = opts.accountId ?? s.accountId ?? (await getDefaultAccountId());
  const tx = await createRecord('transactions', {
    type: 'expense',
    title: s.name,
    amount,
    category: 'Suscripciones',
    date,
    accountId,
    personId: s.holderId ?? ME,
    paymentMethod: s.paymentMethod,
    subscriptionId: s.id,
    budgetId: s.budgetId,
    homeId: s.homeId,
  });
  await addEvent({ subscriptionId: s.id, date, kind: 'payment', amount, transactionId: tx.id });
  const base = s.nextCharge && s.nextCharge <= date ? s.nextCharge : date;
  await updateRecord('subscriptions', s.id, { nextCharge: nextPeriodDate(base, s.period, s.customDays), ...(s.status === 'renewal' ? { status: 'active' } : {}) });
  return tx.id;
}

export async function changeSubscriptionPrice(s: Subscription, amount: number, date = todayISO(), note?: string) {
  if (amount === s.amount) return;
  await addEvent({ subscriptionId: s.id, date, kind: 'price', amount, previousAmount: s.amount, note });
  await updateRecord('subscriptions', s.id, { amount });
}

export async function changeSubscriptionStatus(s: Subscription, status: Subscription['status'], date = todayISO()) {
  await addEvent({ subscriptionId: s.id, date, kind: 'status', status });
  await updateRecord('subscriptions', s.id, { status, ...(status === 'cancelled' ? { cancelDate: s.cancelDate ?? date } : {}) });
}

/** Coste acumulado a partir de los cobros registrados (movimientos reales vinculados). */
export async function accumulatedCost(subscriptionId: string): Promise<number> {
  const txs = await db.transactions.where('subscriptionId').equals(subscriptionId).toArray();
  return txs.reduce((a, t) => a + t.amount, 0);
}
