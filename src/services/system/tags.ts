import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { normalize } from '@/utils/text';
import { uuid, nowISO } from '@/utils/id';
import type { Tag } from '@/types/v2';

export const TAG_COLORS = ['#4F7063', '#8298C5', '#D08A5C', '#B488B8', '#E5A94D', '#5F95B5', '#D07A8C', '#8A9A6E', '#9A86C5', '#C58C6E', '#7D8A99', '#C9A15A'];

export function useTags(): Tag[] {
  return useLiveQuery(() => db.tags.orderBy('name').toArray(), []) ?? [];
}

export async function createTag(name: string, color?: string, extra: Partial<Tag> = {}): Promise<Tag> {
  const clean = name.trim();
  if (!clean) throw new Error('Escribe un nombre para la etiqueta');
  const key = normalize(clean);
  const existing = await db.tags.where('nameKey').equals(key).first();
  if (existing) return existing;
  const now = nowISO();
  const count = await db.tags.count();
  const tag: Tag = { id: uuid(), name: clean, nameKey: key, color: color ?? TAG_COLORS[count % TAG_COLORS.length], createdAt: now, updatedAt: now, ...extra };
  await db.tags.add(tag);
  return tag;
}

export async function updateTag(id: string, patch: Partial<Tag>) {
  const p: Partial<Tag> = { ...patch, updatedAt: nowISO() };
  if (patch.name) {
    const key = normalize(patch.name);
    const clash = await db.tags.where('nameKey').equals(key).first();
    if (clash && clash.id !== id) throw new Error('Ya existe una etiqueta con ese nombre');
    p.nameKey = key;
    p.name = patch.name.trim();
  }
  await db.tags.update(id, p);
}

export async function tagsOf(table: string, recordId: string): Promise<string[]> {
  return (await db.tagLinks.where('[table+recordId]').equals([table, recordId]).toArray()).map((l) => l.tagId);
}

export function useRecordTags(table: string, recordId?: string): Tag[] {
  return useLiveQuery(async () => {
    if (!recordId) return [];
    const ids = await tagsOf(table, recordId);
    return (await db.tags.bulkGet(ids)).filter(Boolean) as Tag[];
  }, [table, recordId]) ?? [];
}

/** Sustituye las etiquetas de un registro. */
export async function setRecordTags(table: string, recordId: string, tagIds: string[]) {
  await db.transaction('rw', db.tagLinks, async () => {
    const current = await db.tagLinks.where('[table+recordId]').equals([table, recordId]).toArray();
    const keep = new Set(tagIds);
    await db.tagLinks.bulkDelete(current.filter((l) => !keep.has(l.tagId)).map((l) => l.id));
    const have = new Set(current.map((l) => l.tagId));
    const now = nowISO();
    await db.tagLinks.bulkAdd(tagIds.filter((t) => !have.has(t)).map((tagId) => ({ id: uuid(), tagId, table, recordId, createdAt: now })));
  });
}

/** Une varias etiquetas en una: los registros conservan una sola referencia. */
export async function mergeTags(targetId: string, sourceIds: string[]) {
  await db.transaction('rw', db.tags, db.tagLinks, async () => {
    for (const src of sourceIds) {
      if (src === targetId) continue;
      const links = await db.tagLinks.where('tagId').equals(src).toArray();
      for (const l of links) {
        const dup = await db.tagLinks.where('[tagId+table+recordId]').equals([targetId, l.table, l.recordId]).first();
        if (dup) await db.tagLinks.delete(l.id);
        else await db.tagLinks.update(l.id, { tagId: targetId });
      }
      await db.tags.delete(src);
    }
  });
}

export async function deleteTag(id: string) {
  await db.transaction('rw', db.tags, db.tagLinks, async () => {
    await db.tagLinks.where('tagId').equals(id).delete();
    await db.tags.delete(id);
  });
}
