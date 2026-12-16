import { db } from '@/database/db';
import { MODULE_BY_TABLE } from '@/constants/modules';
import { uuid, nowISO } from '@/utils/id';
import type { Activity } from '@/types/entities';
import { recordLink } from './links';

const LIMIT = 2000;

/** Registra una acción relevante en el centro de actividad (no cada pulsación). */
export async function logEvent(e: { table?: string; recordId?: string; action: Activity['action']; title: string; module?: string; detail?: string; link?: string; minutes?: number }) {
  if (!e.title) return;
  const meta = e.table ? MODULE_BY_TABLE[e.table] : undefined;
  await db.activity.add({
    id: uuid(),
    module: e.module ?? meta?.key ?? e.table ?? 'system',
    action: e.action,
    title: e.title,
    detail: e.detail,
    minutes: e.minutes,
    table: e.table,
    recordId: e.recordId,
    link: e.link ?? (e.table && e.recordId ? recordLink(e.table, e.recordId) : meta?.path),
    createdAt: nowISO(),
  });
  const count = await db.activity.count();
  if (count > LIMIT) {
    const old = await db.activity.orderBy('createdAt').limit(count - LIMIT).primaryKeys();
    await db.activity.bulkDelete(old);
  }
}
