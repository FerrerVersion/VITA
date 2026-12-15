import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/database/db';
import { createRecord, duplicateRecord, removeRecords, restoreSnapshot } from '@/database/repositories/base';
import { completeTask } from '@/services/recurring';
import { evaluateNotifications } from '@/services/notifications';
import { addToList } from '@/features/shopping/service';
import { syncLinkedExpense } from '@/services/linkedExpense';
import { todayISO } from '@/utils/dates';
import type { Task } from '@/types/entities';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('repositorios', () => {
  it('crea registros con UUID y fechas', async () => {
    const t = await createRecord('tasks', { title: 'Regar', status: 'pending', priority: 'medium' });
    expect(t.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(t.createdAt).toBeTruthy();
    expect(t.updatedAt).toBeTruthy();
  });

  it('elimina en cascada y restaura con deshacer', async () => {
    const trip = await createRecord('trips', { name: 'Lisboa', status: 'planning' });
    await createRecord('tripItems', { tripId: trip.id, kind: 'packing', title: 'Cargador' });
    const tx = await createRecord('transactions', { type: 'expense', title: 'Vuelo', amount: 12000, date: '2026-05-01', category: 'Viajes', tripId: trip.id });
    const snap = await removeRecords('trips', [trip.id]);
    expect(await db.trips.count()).toBe(0);
    expect(await db.tripItems.count()).toBe(0);
    expect((await db.transactions.get(tx.id))?.tripId).toBeUndefined(); // el gasto se conserva, sin vínculo
    await restoreSnapshot(snap);
    expect(await db.trips.count()).toBe(1);
    expect(await db.tripItems.count()).toBe(1);
    expect((await db.transactions.get(tx.id))?.tripId).toBe(trip.id);
  });

  it('duplica un registro con sus hijos', async () => {
    const list = await createRecord('shoppingLists', { name: 'Semana', status: 'active' });
    await createRecord('shoppingItems', { listId: list.id, name: 'Pan', bought: 0 });
    const copy = await duplicateRecord('shoppingLists', list.id);
    expect(copy).toBeTruthy();
    expect(await db.shoppingItems.where('listId').equals(copy!).count()).toBe(1);
  });
});

describe('reglas sin duplicados', () => {
  it('una tarea recurrente genera la siguiente ocurrencia una sola vez', async () => {
    const t = (await createRecord('tasks', { title: 'Basura', status: 'pending', priority: 'medium', dueDate: todayISO(), recurrence: { freq: 'daily' } })) as unknown as Task;
    await completeTask(t);
    await completeTask(t); // doble toque
    const all = await db.tasks.toArray();
    expect(all).toHaveLength(2);
    expect(all.filter((x) => x.status === 'pending')).toHaveLength(1);
  });

  it('añadir el mismo producto pendiente suma cantidad en lugar de duplicar', async () => {
    const list = await createRecord('shoppingLists', { name: 'Compra', status: 'active' });
    await addToList(list.id, { name: 'Leche', quantity: 1 });
    await addToList(list.id, { name: 'leche', quantity: 2 });
    const items = await db.shoppingItems.toArray();
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(3);
    expect(await db.frequentProducts.count()).toBe(1);
  });

  it('las notificaciones no se repiten al evaluarlas varias veces', async () => {
    await createRecord('tasks', { title: 'Pagar alquiler', status: 'pending', priority: 'high', dueDate: todayISO() });
    const first = await evaluateNotifications();
    const second = await evaluateNotifications();
    expect(first.length).toBeGreaterThan(0);
    expect(second).toHaveLength(0);
  });

  it('el gasto vinculado a un repostaje se actualiza sin duplicarse', async () => {
    const opts = { field: 'vehicleId' as const, ownerId: 'v1', sourceId: 'r1', title: 'Repostaje', date: '2026-02-01', category: 'Vehículos' };
    await syncLinkedExpense({ ...opts, amount: 5000 });
    await syncLinkedExpense({ ...opts, amount: 5500 });
    const txs = await db.transactions.toArray();
    expect(txs).toHaveLength(1);
    expect(txs[0].amount).toBe(5500);
    await syncLinkedExpense({ ...opts, amount: undefined });
    expect(await db.transactions.count()).toBe(0);
  });
});
