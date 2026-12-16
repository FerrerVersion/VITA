import { confirm } from '@/components/ui/Confirm';
import { toast } from '@/components/ui/Toast';
import { duplicateRecord, recordTitle, removeRecords, restoreSnapshot, table, updateRecord } from '@/database/repositories/base';
import { registerTransactionExceptions } from '@/services/recurring';
import type { Transaction } from '@/types/entities';
import { dropTrashEntries, moveToTrash } from '@/services/system/trash';
import { toggleGlobalFavorite } from '@/services/system/favorites';

/** Elimina con confirmación previa y opción de deshacer. */
export async function deleteWithUndo(tableName: string, ids: string[], opts: { label?: string; skipConfirm?: boolean; onDone?: () => void } = {}) {
  if (!ids.length) return false;
  let label = opts.label;
  if (!label) {
    if (ids.length === 1) {
      const rec = await table(tableName).get(ids[0]);
      label = `«${recordTitle(rec) || 'este elemento'}»`;
    } else label = `${ids.length} elementos`;
  }
  if (!opts.skipConfirm) {
    const ok = await confirm({ title: `¿Eliminar ${label}?`, message: 'Irá a la papelera, desde donde podrás restaurarlo.', confirmLabel: 'Eliminar', danger: true });
    if (!ok) return false;
  }
  try {
    const snapshot = await removeRecords(tableName, ids);
    if (tableName === 'transactions') await registerTransactionExceptions((snapshot.transactions ?? []) as unknown as Transaction[]);
    const trashIds = await moveToTrash(tableName, snapshot);
    opts.onDone?.();
    toast.success(ids.length === 1 ? 'Movido a la papelera' : `${ids.length} elementos movidos a la papelera`, {
      label: 'Deshacer',
      onClick: async () => {
        await restoreSnapshot(snapshot);
        await dropTrashEntries(trashIds);
        toast.info('Restaurado');
      },
    });
    return true;
  } catch (e) {
    toast.error((e as Error).message || 'No se pudo eliminar');
    return false;
  }
}

export async function duplicate(tableName: string, id: string, overrides?: Record<string, unknown>) {
  const newId = await duplicateRecord(tableName, id, overrides);
  if (newId) toast.success('Duplicado');
  return newId;
}

export async function toggleFavorite(tableName: string, id: string, current?: number | boolean) {
  await updateRecord(tableName, id, { favorite: current ? 0 : 1 });
}

export async function setField(tableName: string, id: string, patch: Record<string, unknown>) {
  await updateRecord(tableName, id, patch);
}

/** Favoritos globales (referencias). Para tablas con campo propio `favorite` se usa ese campo. */
export async function toggleAnyFavorite(tableName: string, id: string) {
  const added = await toggleGlobalFavorite(tableName, id);
  toast.success(added ? 'Añadido a favoritos' : 'Quitado de favoritos');
}
