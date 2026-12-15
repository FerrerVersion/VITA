import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { ME } from './finance';

type OwnerField = 'vehicleId' | 'petId' | 'maintenanceId' | 'tripId' | 'planId';

/**
 * Mantiene un único gasto vinculado a un registro (repostaje, veterinario…).
 * Crea, actualiza o elimina el movimiento según el coste, sin duplicados.
 */
export async function syncLinkedExpense(opts: { field: OwnerField; ownerId: string; sourceId: string; amount?: number; title: string; date: string; category: string }) {
  const existing = (await db.transactions.where(opts.field).equals(opts.ownerId).toArray()).find((t) => t.sourceId === opts.sourceId);
  if (!opts.amount || opts.amount <= 0) {
    if (existing) await db.transactions.delete(existing.id);
    return;
  }
  if (existing) {
    await updateRecord('transactions', existing.id, { amount: opts.amount, title: opts.title, date: opts.date });
  } else {
    await createRecord('transactions', { type: 'expense', title: opts.title, amount: opts.amount, date: opts.date, category: opts.category, [opts.field]: opts.ownerId, sourceId: opts.sourceId, payerId: ME, paymentMethod: 'Tarjeta' });
  }
}
