import { db } from '@/database/db';
import { recordTitle } from '@/database/repositories/base';
import { MODULE_BY_TABLE } from '@/constants/modules';
import { recordLink } from './links';
import { tableLabel } from './trash';
import { formatMoney } from '@/utils/money';
import { formatDate } from '@/utils/dates';

export interface ResolvedRecord {
  table: string;
  id: string;
  title: string;
  subtitle?: string;
  link?: string;
  module: string;
  moduleLabel: string;
  color: string;
  rec: Record<string, unknown>;
}

function subtitleOf(table: string, r: Record<string, unknown>): string | undefined {
  if (table === 'transactions' && typeof r.amount === 'number') return `${formatMoney(r.amount)} · ${formatDate(r.date as string)}`;
  if (typeof r.date === 'string') return formatDate(r.date);
  if (typeof r.dueDate === 'string') return formatDate(r.dueDate);
  if (typeof r.category === 'string') return r.category;
  return undefined;
}

/** Resuelve referencias {tabla, id} al registro original (sin copias). Omite los que ya no existen. */
export async function resolveRecords(refs: { table: string; recordId: string }[]): Promise<ResolvedRecord[]> {
  const byTable = new Map<string, string[]>();
  for (const r of refs) byTable.set(r.table, [...(byTable.get(r.table) ?? []), r.recordId]);
  const out: ResolvedRecord[] = [];
  for (const [table, ids] of byTable) {
    let rows: (Record<string, unknown> | undefined)[] = [];
    try {
      rows = await db.table(table).bulkGet(ids);
    } catch {
      continue;
    }
    for (const r of rows) {
      if (!r) continue;
      const meta = MODULE_BY_TABLE[table];
      out.push({
        table,
        id: r.id as string,
        title: recordTitle(r) || (r.text as string | undefined)?.slice(0, 60) || 'Sin título',
        subtitle: subtitleOf(table, r),
        link: recordLink(table, r.id as string, r),
        module: meta?.key ?? table,
        moduleLabel: tableLabel(table),
        color: meta?.color ?? '#7D877F',
        rec: r,
      });
    }
  }
  return out;
}
