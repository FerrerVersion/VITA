import { db } from '../db';
import { createRecord } from './base';

/** Categorías personalizadas por ámbito (shopping, expense, income, tasks, notes, documents…). */
export async function addCustomCategory(scope: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const exists = await db.categories.where('[scope+name]').equals([scope, trimmed]).first();
  if (exists) return exists;
  return createRecord('categories', { scope, name: trimmed }, { log: false });
}

export async function removeCustomCategory(id: string) {
  await db.categories.delete(id);
}
