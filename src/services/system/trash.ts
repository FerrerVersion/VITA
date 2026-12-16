import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { recordTitle, restoreSnapshot, table, type Snapshot } from '@/database/repositories/base';
import { MODULE_BY_TABLE } from '@/constants/modules';
import { uuid, nowISO } from '@/utils/id';
import { getV2 } from './settings2';
import { logEvent } from './activityLog';
import type { TrashEntry } from '@/types/v2';

/** Tablas cuyos registros no pasan por la papelera (internas o de bajo valor). */
const SKIP = new Set(['notifications', 'activity', 'trash', 'automationRuns', 'favorites', 'tagLinks', 'files']);

/** Etiqueta de módulo para tablas hijas o sin módulo propio. */
const TABLE_LABELS: Record<string, string> = {
  shoppingItems: 'Productos de la compra', tripItems: 'Elementos de viaje', goalMilestones: 'Hitos', savingsMovements: 'Movimientos de hucha',
  petLogs: 'Registros de mascota', vehicleRecords: 'Registros de vehículo', settlements: 'Liquidaciones', transfers: 'Transferencias',
  accounts: 'Cuentas', albums: 'Álbumes', favoriteMenus: 'Menús favoritos', habitLogs: 'Registros de hábitos', routineRuns: 'Ejecuciones de rutina',
  healthLogs: 'Salud', foods: 'Alimentos', exercises: 'Ejercicios', workoutTemplates: 'Rutinas de entrenamiento', workoutSessions: 'Entrenamientos',
  projectPhases: 'Fases de proyecto', homeRooms: 'Habitaciones', homeBills: 'Facturas', homeItems: 'Electrodomésticos y mobiliario',
  subscriptionEvents: 'Historial de suscripciones', loanPayments: 'Pagos de préstamos', wealthItems: 'Patrimonio', templates: 'Plantillas',
  tags: 'Etiquetas', automations: 'Automatizaciones', proposals: 'Propuestas', categories: 'Categorías', frequentProducts: 'Productos frecuentes',
};

export function tableLabel(t: string): string {
  return MODULE_BY_TABLE[t]?.label ?? TABLE_LABELS[t] ?? t;
}

/** Guarda en la papelera una instantánea devuelta por removeRecords. */
export async function moveToTrash(tableName: string, snapshot: Snapshot): Promise<string[]> {
  if (SKIP.has(tableName)) return [];
  const main = snapshot[tableName] ?? [];
  if (!main.length) return [];
  const ids: string[] = [];
  // Una entrada por registro principal; los registros enlazados van con el primero para restaurarse juntos.
  const rest: Snapshot = Object.fromEntries(Object.entries(snapshot).filter(([t]) => t !== tableName));
  const deletedAt = nowISO();
  for (const [i, rec] of main.entries()) {
    const entry: TrashEntry = {
      id: uuid(),
      table: tableName,
      module: MODULE_BY_TABLE[tableName]?.key ?? tableName,
      recordId: rec.id,
      title: recordTitle(rec) || (rec as Record<string, unknown>).text?.toString().slice(0, 60) || 'Elemento sin título',
      snapshot: i === 0 ? { [tableName]: [rec], ...rest } : { [tableName]: [rec] },
      deletedAt,
    };
    await db.trash.add(entry);
    ids.push(entry.id);
  }
  return ids;
}

/** Restaura elementos de la papelera. Los registros vinculados vuelven en la misma transacción. */
export async function restoreFromTrash(ids: string[]) {
  const entries = (await db.trash.bulkGet(ids)).filter(Boolean) as TrashEntry[];
  for (const e of entries) {
    await restoreSnapshot(e.snapshot as Snapshot);
    await db.trash.delete(e.id);
    await logEvent({ table: e.table, recordId: e.recordId, action: 'restored', title: e.title });
  }
  return entries.length;
}

/** Elimina definitivamente (los archivos quedan huérfanos y se limpian desde Ajustes → Almacenamiento). */
export async function purgeTrash(ids: string[]) {
  const entries = (await db.trash.bulkGet(ids)).filter(Boolean) as TrashEntry[];
  await dropReferences(entries);
  await db.trash.bulkDelete(ids);
}

export async function emptyTrash() {
  await dropReferences(await db.trash.toArray());
  await db.trash.clear();
}

/** Al borrar definitivamente, se eliminan también sus favoritos y etiquetas. */
async function dropReferences(entries: TrashEntry[]) {
  for (const e of entries) {
    await db.favorites.where('[table+recordId]').equals([e.table, e.recordId]).delete();
    await db.tagLinks.where('[table+recordId]').equals([e.table, e.recordId]).delete();
  }
}

/** Limpieza automática según la conservación configurada (se ejecuta mientras VITA está activa). */
export async function autoPurgeTrash(now = new Date()) {
  const { trashDays } = await getV2();
  if (!trashDays) return 0;
  const limit = new Date(now.getTime() - trashDays * 86_400_000).toISOString();
  const old = await db.trash.where('deletedAt').below(limit).primaryKeys();
  if (old.length) await purgeTrash(old);
  return old.length;
}

/** Al deshacer justo después de borrar, la entrada de la papelera sobra. */
export async function dropTrashEntries(ids: string[]) {
  if (ids.length) await db.trash.bulkDelete(ids);
}

export function useTrash() {
  return useLiveQuery(() => db.trash.orderBy('deletedAt').reverse().toArray(), []);
}

export function trashExpiry(entry: TrashEntry, days: number): Date | null {
  if (!days) return null;
  return new Date(new Date(entry.deletedAt).getTime() + days * 86_400_000);
}

/** Comprueba si un registro existe todavía (para enlaces desde favoritos/etiquetas). */
export async function recordExists(t: string, id: string) {
  return !!(await table(t).get(id));
}
