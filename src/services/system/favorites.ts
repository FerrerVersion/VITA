import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { uuid, nowISO } from '@/utils/id';

/** Tablas que ya tenían un campo `favorite` propio (se respeta y se muestra también en Favoritos). */
export const LEGACY_FAVORITE_TABLES = ['plans', 'memories', 'wishes', 'recipes', 'shoppingLists', 'frequentProducts'];

export async function isFavorite(table: string, recordId: string) {
  return !!(await db.favorites.where('[table+recordId]').equals([table, recordId]).first());
}

export async function toggleGlobalFavorite(table: string, recordId: string): Promise<boolean> {
  const existing = await db.favorites.where('[table+recordId]').equals([table, recordId]).first();
  if (existing) {
    await db.favorites.delete(existing.id);
    return false;
  }
  await db.favorites.add({ id: uuid(), table, recordId, createdAt: nowISO() });
  return true;
}

export function useFavoriteKeys(): Set<string> {
  const rows = useLiveQuery(() => db.favorites.toArray(), []) ?? [];
  return new Set(rows.map((r) => `${r.table}:${r.recordId}`));
}
