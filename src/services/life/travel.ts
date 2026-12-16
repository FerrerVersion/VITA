import { differenceInCalendarDays, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { createRecord } from '@/database/repositories/base';
import { ME } from '@/services/finance';
import { getDefaultAccountId } from '@/services/accounts';
import { todayISO } from '@/utils/dates';
import type { Transaction, Trip, TripItem } from '@/types/entities';

export const tripLength = (t: Pick<Trip, 'startDate' | 'endDate'>) => (t.startDate ? differenceInCalendarDays(parseISO(t.endDate ?? t.startDate), parseISO(t.startDate)) + 1 : 0);

export const isTripActive = (t: Trip, today = todayISO()) => !!t.startDate && t.status !== 'cancelled' && t.startDate <= today && (t.endDate ?? t.startDate) >= today;

/** Viaje en curso (o el próximo si no hay ninguno en curso). */
export async function currentTrip(today = todayISO()): Promise<{ trip?: Trip; active: boolean }> {
  const trips = (await db.trips.toArray()).filter((t) => t.status !== 'cancelled' && t.startDate);
  const active = trips.find((t) => isTripActive(t, today));
  if (active) return { trip: active, active: true };
  const next = trips.filter((t) => t.startDate! > today).sort((a, b) => a.startDate!.localeCompare(b.startDate!))[0];
  return { trip: next, active: false };
}

/** Presupuesto del viaje: total, diario (hoy y media) y por categoría. */
export function tripBudget(t: Trip, expenses: Transaction[], today = todayISO()) {
  const exp = expenses.filter((e) => e.type === 'expense');
  const spent = exp.reduce((a, e) => a + e.amount, 0);
  const spentToday = exp.filter((e) => e.date === today).reduce((a, e) => a + e.amount, 0);
  const days = tripLength(t);
  const elapsed = t.startDate && today >= t.startDate ? Math.min(days, differenceInCalendarDays(parseISO(today), parseISO(t.startDate)) + 1) : 0;
  const byCategory = Object.entries(exp.reduce<Record<string, number>>((m, e) => ({ ...m, [e.category ?? 'Otros']: (m[e.category ?? 'Otros'] ?? 0) + e.amount }), {}))
    .map(([category, amount]) => ({ category, amount, budget: t.categoryBudgets?.[category] }))
    .sort((a, b) => b.amount - a.amount);
  for (const [category, budget] of Object.entries(t.categoryBudgets ?? {})) if (!byCategory.some((c) => c.category === category)) byCategory.push({ category, amount: 0, budget });
  const dailyBudget = t.dailyBudget ?? (t.budget && days ? Math.round(t.budget / days) : undefined);
  return { spent, spentToday, days, elapsed, dailyBudget, avgPerDay: elapsed ? Math.round(spent / elapsed) : 0, byCategory, remaining: t.budget ? t.budget - spent : undefined };
}

/**
 * Gasto en moneda extranjera con cambio manual: se guarda el importe original, la moneda y el tipo,
 * y el importe en la moneda principal (redondeado al céntimo) es el que cuenta en Economía.
 */
export async function addTripExpense(t: Trip, input: { title: string; amount: number; currency?: string; category?: string; accountId?: string; date?: string }) {
  const fx = input.currency ? t.currencies?.find((c) => c.code === input.currency) : undefined;
  const base = fx ? Math.round(input.amount * fx.rate) : input.amount;
  return createRecord('transactions', {
    type: 'expense', title: input.title, amount: base, date: input.date ?? todayISO(), category: input.category ?? 'Viajes', tripId: t.id,
    payerId: ME, personId: ME, accountId: input.accountId ?? (await getDefaultAccountId()), paymentMethod: 'Tarjeta',
    ...(fx ? { originalCurrency: fx.code, originalAmount: input.amount, fxRate: fx.rate } : {}),
  } as Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>);
}

const TEMPLATE_KINDS: TripItem['kind'][] = ['packing', 'todo'];

/** Plantilla de viaje: equipaje y tareas previas (sin fechas, sin estado, sin gastos). */
export async function saveTripTemplate(t: Trip, name: string) {
  const items = (await db.tripItems.where('tripId').equals(t.id).toArray()).filter((i) => TEMPLATE_KINDS.includes(i.kind));
  return createRecord('templates', { kind: 'trip' as const, name, data: { items: items.map((i) => ({ kind: i.kind, title: i.title, packingCategory: i.packingCategory, notes: i.notes })), dailyBudget: t.dailyBudget } });
}

export async function applyTripTemplate(templateId: string, tripId: string) {
  const tpl = await db.templates.get(templateId);
  if (!tpl) return 0;
  const existing = new Set((await db.tripItems.where('tripId').equals(tripId).toArray()).map((i) => `${i.kind}:${i.title.toLowerCase()}`));
  let n = 0;
  for (const i of (tpl.data.items as Partial<TripItem>[]) ?? []) {
    if (!i.title || existing.has(`${i.kind}:${i.title.toLowerCase()}`)) continue;
    await createRecord('tripItems', { ...i, tripId, done: 0 } as Omit<TripItem, 'id' | 'createdAt' | 'updatedAt'>, { log: false });
    n++;
  }
  return n;
}
