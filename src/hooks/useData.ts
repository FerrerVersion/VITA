import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import type { Profile } from '@/types/entities';

/** Perfil del usuario (undefined mientras carga, null si no existe). */
export function useProfile(): Profile | null | undefined {
  return useLiveQuery(async () => (await db.profile.get('me')) ?? null, []);
}

export function useUnreadCount() {
  return useLiveQuery(() => db.notifications.where('read').equals(0).count(), []) ?? 0;
}
