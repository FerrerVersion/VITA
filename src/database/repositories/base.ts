import { fireTrigger } from '@/services/automations/engine';
import type { Table } from 'dexie';
import { db } from '../db';
import { uuid, nowISO } from '@/utils/id';
import { CASCADE_DELETE, CASCADE_UNLINK, DOCUMENT_RELATED } from './relations';
import { MODULE_BY_TABLE } from '@/constants/modules';
import type { Activity } from '@/types/entities';
import { recordLink } from '@/services/system/links';

type AnyRecord = { id: string; [k: string]: unknown };

export function table(name: string): Table<AnyRecord, string> {
  return db.table(name);
}

/** Campo que se usa como título legible de un registro. */
export function recordTitle(rec: Record<string, unknown> | undefined): string {
  if (!rec) return '';
  return String(rec.title || rec.name || (rec.brand ? `${rec.brand} ${rec.model ?? ''}` : '')).trim();
}

export async function logActivity(tableName: string, action: Activity['action'], rec: Record<string, unknown>) {
  emitTriggers(tableName, action, rec);
  const meta = MODULE_BY_TABLE[tableName];
  if (!meta) return;
  const title = recordTitle(rec);
  if (!title) return;
  await db.activity.add({
    id: uuid(),
    module: meta.key,
    action,
    title,
    table: tableName,
    recordId: typeof rec.id === 'string' ? rec.id : undefined,
    link: (action !== 'deleted' && typeof rec.id === 'string' ? recordLink(tableName, rec.id, rec) : undefined) ?? meta.path,
    createdAt: nowISO(),
  });
  // Historial acotado para no crecer sin límite.
  const count = await db.activity.count();
  if (count > 2000) {
    const old = await db.activity.orderBy('createdAt').limit(count - 2000).primaryKeys();
    await db.activity.bulkDelete(old);
  }
}

export async function createRecord<T extends object>(tableName: string, data: T, opts: { log?: boolean } = {}): Promise<T & { id: string; createdAt: string; updatedAt: string }> {
  const now = nowISO();
  const rec = { id: uuid(), ...data, createdAt: now, updatedAt: now } as T & { id: string; createdAt: string; updatedAt: string };
  await table(tableName).add(rec as unknown as AnyRecord);
  if (opts.log !== false) await logActivity(tableName, 'created', rec as Record<string, unknown>);
  return rec;
}

export async function updateRecord(tableName: string, id: string, patch: Record<string, unknown>, opts: { log?: Activity['action'] | false } = {}) {
  const clean: Record<string, unknown> = { ...patch, updatedAt: nowISO() };
  delete clean.id;
  delete clean.createdAt;
  await table(tableName).update(id, clean);
  if (opts.log) {
    const rec = await table(tableName).get(id);
    if (rec) await logActivity(tableName, opts.log, rec);
  }
}

/** Guarda un registro: crea si no tiene id, actualiza si ya existe. */
export async function saveRecord(tableName: string, data: Record<string, unknown>): Promise<string> {
  if (data.id && (await table(tableName).get(data.id as string))) {
    await updateRecord(tableName, data.id as string, data);
    return data.id as string;
  }
  const rec = await createRecord(tableName, data);
  return rec.id;
}

export async function duplicateRecord(tableName: string, id: string, overrides: Record<string, unknown> = {}): Promise<string | undefined> {
  const original = await table(tableName).get(id);
  if (!original) return;
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = original;
  const titleKey = 'title' in rest ? 'title' : 'name' in rest ? 'name' : null;
  const copy: Record<string, unknown> = { ...rest, ...overrides };
  if (titleKey && !(titleKey in overrides)) copy[titleKey] = `${rest[titleKey]} (copia)`;
  return db.transaction('rw', db.tables, async () => {
    const created = await createRecord(tableName, copy);
    for (const c of CASCADE_DELETE[tableName] ?? []) {
      const children = await table(c.table).where(c.field).equals(id).toArray();
      const now = nowISO();
      await table(c.table).bulkAdd(children.map((ch) => ({ ...ch, id: uuid(), [c.field]: created.id, createdAt: now, updatedAt: now })));
    }
    return created.id;
  });
}

/** Instantánea para deshacer: registros eliminados y registros modificados antes del cambio. */
export type Snapshot = Record<string, AnyRecord[]>;

/** Movimientos, transferencias y liquidaciones enlazados que deben borrarse juntos. */
async function financeClosure(tableName: string, ids: string[]): Promise<Record<string, Set<string>>> {
  if (!['transactions', 'transfers', 'settlements'].includes(tableName)) return {};
  const out = { transactions: new Set<string>(), transfers: new Set<string>(), settlements: new Set<string>() };
  const transferIds = new Set<string>();
  if (tableName === 'transactions') for (const t of await db.transactions.bulkGet(ids)) if (t?.transferId) transferIds.add(t.transferId);
  if (tableName === 'transfers') ids.forEach((i) => transferIds.add(i));
  if (tableName === 'settlements') for (const s of await db.settlements.bulkGet(ids)) if (s?.transferId) transferIds.add(s.transferId);
  for (const tr of await db.transfers.bulkGet([...transferIds])) {
    if (!tr) continue;
    out.transfers.add(tr.id);
    if (tr.settlementId) out.settlements.add(tr.settlementId);
  }
  if (transferIds.size) for (const leg of await db.transactions.where('transferId').anyOf([...transferIds]).toArray()) out.transactions.add(leg.id);
  return out;
}

export async function removeRecords(tableName: string, ids: string[]): Promise<Snapshot> {
  const snapshot: Snapshot = {};
  const push = (t: string, rows: AnyRecord[]) => {
    if (!rows.length) return;
    snapshot[t] = [...(snapshot[t] ?? []), ...rows];
  };
  await db.transaction('rw', db.tables, async () => {
    const rows = (await table(tableName).bulkGet(ids)).filter(Boolean) as AnyRecord[];
    push(tableName, rows);
    // Transferencias y liquidaciones: sus partes se eliminan siempre juntas (nunca queda media transferencia).
    const linked = await financeClosure(tableName, ids);
    for (const [t, set] of Object.entries(linked)) {
      if (t === tableName || !set.size) continue;
      const extra = (await table(t).bulkGet([...set])).filter(Boolean) as AnyRecord[];
      push(t, extra);
      await table(t).bulkDelete(extra.map((r) => r.id));
    }
    if (linked[tableName]) ids = [...new Set([...ids, ...linked[tableName]])];
    const extraSame = (await table(tableName).bulkGet(ids)).filter((r) => r && !rows.some((x) => x.id === r.id)) as AnyRecord[];
    push(tableName, extraSame);
    for (const c of CASCADE_DELETE[tableName] ?? []) {
      const children = await table(c.table).where(c.field).anyOf(ids).toArray();
      push(c.table, children);
      await table(c.table).bulkDelete(children.map((c2) => c2.id));
    }
    for (const c of CASCADE_UNLINK[tableName] ?? []) {
      const linked = await table(c.table).filter((r) => ids.includes(r[c.field] as string)).toArray();
      push(c.table, linked);
      for (const l of linked) await table(c.table).update(l.id, { [c.field]: undefined });
    }
    const rel = DOCUMENT_RELATED[tableName];
    if (rel) {
      const docs = await db.documents.where('relatedId').anyOf(ids).toArray();
      push('documents', docs as unknown as AnyRecord[]);
      for (const d of docs) await db.documents.update(d.id, { relatedType: undefined, relatedId: undefined });
    }
    await table(tableName).bulkDelete(ids);
  });
  for (const r of snapshot[tableName] ?? []) await logActivity(tableName, 'deleted', r);
  return snapshot;
}

export async function restoreSnapshot(snapshot: Snapshot) {
  await db.transaction('rw', db.tables, async () => {
    for (const [t, rows] of Object.entries(snapshot)) await table(t).bulkPut(rows);
  });
}

/** Traduce la actividad en activadores de automatizaciones. */
function emitTriggers(tableName: string, action: Activity['action'], rec: Record<string, unknown>) {
  if (action === 'created') {
    fireTrigger('record.created', { table: tableName, record: rec });
    if (tableName === 'transactions' && rec.type === 'income') fireTrigger('income.created', { table: tableName, record: rec });
    if (tableName === 'transactions' && rec.type === 'expense') fireTrigger('expense.created', { table: tableName, record: rec });
  } else if (action === 'updated') fireTrigger('record.updated', { table: tableName, record: rec });
  else if (action === 'completed' && tableName === 'tasks') fireTrigger('task.completed', { table: tableName, record: rec });
}
