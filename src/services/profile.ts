import { db } from '@/database/db';
import { nowISO } from '@/utils/id';
import type { Profile } from '@/types/entities';

export async function saveProfile(patch: Partial<Profile>) {
  const existing = await db.profile.get('me');
  const now = nowISO();
  await db.profile.put({ name: '', onboarded: false, createdAt: now, ...existing, ...patch, id: 'me', updatedAt: now });
}
