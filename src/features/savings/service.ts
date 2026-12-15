import { differenceInCalendarDays, parseISO, addDays, format } from 'date-fns';
import type { SavingsMovement } from '@/types/entities';

export function savedAmount(movs: SavingsMovement[], savingsId?: string) {
  return movs.filter((m) => !savingsId || m.savingsId === savingsId).reduce((a, m) => a + (m.type === 'deposit' ? m.amount : -m.amount), 0);
}

/** Estimación de fecha de finalización a partir del ritmo medio de ahorro (si hay datos suficientes). */
export function estimateCompletion(movs: SavingsMovement[], target: number): string | null {
  if (movs.length < 2) return null;
  const sorted = [...movs].sort((a, b) => a.date.localeCompare(b.date));
  const saved = savedAmount(sorted);
  if (saved >= target) return null;
  const days = differenceInCalendarDays(new Date(), parseISO(sorted[0].date));
  if (days < 7 || saved <= 0) return null;
  const perDay = saved / days;
  const remainingDays = Math.ceil((target - saved) / perDay);
  if (!Number.isFinite(remainingDays) || remainingDays > 365 * 50) return null;
  return format(addDays(new Date(), remainingDays), 'yyyy-MM-dd');
}

export function savingsSeries(movs: SavingsMovement[]) {
  let acc = 0;
  return [...movs].sort((a, b) => a.date.localeCompare(b.date)).map((m) => {
    acc += m.type === 'deposit' ? m.amount : -m.amount;
    return { label: m.date.slice(5).split('-').reverse().join('/'), date: m.date, saved: acc };
  });
}
