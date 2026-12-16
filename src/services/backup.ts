import { strToU8, strFromU8, zip, unzip, type Unzipped } from 'fflate';
import { db } from '@/database/db';
import { DATA_TABLES } from '@/database/schema';
import { DB_VERSION } from '@/database/migrations';
import { usePrefs, PREF_DEFAULTS } from '@/hooks/usePrefs';
import { ensureFinanceIntegrity } from './accounts';
import type { FileRecord } from '@/types/entities';

export const BACKUP_FORMAT = 1;
export const APP_VERSION = '1.0.0';

export interface BackupManifest {
  app: 'VITA';
  format: number;
  appVersion: string;
  dbVersion: number;
  exportedAt: string;
  tables: Record<string, number>;
  files: number;
  includesFiles: boolean;
  includesPrefs: boolean;
}

const zipAsync = (data: Record<string, Uint8Array>) =>
  new Promise<Uint8Array>((res, rej) => zip(data, { level: 6 }, (err, out) => (err ? rej(err) : res(out))));
const unzipAsync = (data: Uint8Array) => new Promise<Unzipped>((res, rej) => unzip(data, (err, out) => (err ? rej(err) : res(out))));

export interface ExportOptions {
  tables?: string[];
  files?: boolean;
  prefs?: boolean;
}

/** Crea un archivo .vita (ZIP) con registros JSON, archivos binarios y preferencias. */
export async function exportBackup(opts: ExportOptions = {}): Promise<Blob> {
  const tables = opts.tables ?? DATA_TABLES;
  const includeFiles = opts.files ?? true;
  const includePrefs = opts.prefs ?? true;
  const entries: Record<string, Uint8Array> = {};
  const counts: Record<string, number> = {};
  const data: Record<string, unknown[]> = {};
  for (const t of tables) {
    const rows = await db.table(t).toArray();
    data[t] = rows;
    counts[t] = rows.length;
  }
  entries['data.json'] = strToU8(JSON.stringify(data));
  let fileCount = 0;
  if (includeFiles) {
    const meta: Omit<FileRecord, 'blob' | 'thumb'>[] = [];
    await db.files.each((f) => {
      fileCount++;
      const { blob: _b, thumb: _t, ...m } = f;
      meta.push({ ...m, hasThumb: !!f.thumb } as Omit<FileRecord, 'blob' | 'thumb'>);
    });
    for (const m of meta) {
      const f = (await db.files.get(m.id))!;
      entries[`files/${m.id}`] = new Uint8Array(await f.blob.arrayBuffer());
      if (f.thumb) entries[`files/${m.id}.thumb`] = new Uint8Array(await f.thumb.arrayBuffer());
    }
    entries['files.json'] = strToU8(JSON.stringify(meta));
  }
  if (includePrefs) {
    const { set: _s, setView: _v, reset: _r, ...prefs } = usePrefs.getState();
    entries['prefs.json'] = strToU8(JSON.stringify(prefs));
  }
  const manifest: BackupManifest = {
    app: 'VITA', format: BACKUP_FORMAT, appVersion: APP_VERSION, dbVersion: DB_VERSION, exportedAt: new Date().toISOString(),
    tables: counts, files: fileCount, includesFiles: includeFiles, includesPrefs: includePrefs,
  };
  entries['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  const out = await zipAsync(entries);
  return new Blob([out as BlobPart], { type: 'application/zip' });
}

export interface ImportResult {
  manifest: BackupManifest;
  added: number;
  updated: number;
  skipped: number;
  files: number;
  perTable: Record<string, { added: number; updated: number; skipped: number }>;
}

export async function readBackupManifest(file: Blob): Promise<{ manifest: BackupManifest; archive: Unzipped }> {
  let archive: Unzipped;
  try {
    archive = await unzipAsync(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new Error('El archivo no es una copia de VITA válida.');
  }
  if (!archive['manifest.json']) throw new Error('El archivo no contiene un manifiesto de VITA.');
  const manifest = JSON.parse(strFromU8(archive['manifest.json'])) as BackupManifest;
  if (manifest.app !== 'VITA') throw new Error('El archivo no pertenece a VITA.');
  if (manifest.format > BACKUP_FORMAT || manifest.dbVersion > DB_VERSION)
    throw new Error(`Esta copia se creó con una versión más reciente de VITA (${manifest.appVersion}). Actualiza la aplicación para importarla.`);
  return { manifest, archive };
}

/**
 * Importa una copia. Modo 'merge': añade lo nuevo y actualiza si la copia es más reciente (sin duplicar ids).
 * Modo 'replace': borra todos los datos actuales y restaura la copia.
 */
export async function importBackup(file: Blob, mode: 'merge' | 'replace'): Promise<ImportResult> {
  const { manifest, archive } = await readBackupManifest(file);
  const data = JSON.parse(strFromU8(archive['data.json'])) as Record<string, { id?: string; key?: string; updatedAt?: string }[]>;
  const result: ImportResult = { manifest, added: 0, updated: 0, skipped: 0, files: 0, perTable: {} };
  const fileMeta = archive['files.json'] ? (JSON.parse(strFromU8(archive['files.json'])) as (Omit<FileRecord, 'blob' | 'thumb'> & { hasThumb?: boolean })[]) : [];

  await db.transaction('rw', db.tables, async () => {
    if (mode === 'replace') for (const t of db.tables) await t.clear();
    for (const [tableName, rows] of Object.entries(data)) {
      if (!DATA_TABLES.includes(tableName)) continue;
      const tbl = db.table(tableName);
      const stats = { added: 0, updated: 0, skipped: 0 };
      const pk = tbl.schema.primKey.keyPath as string;
      for (const row of rows) {
        const key = (row as Record<string, unknown>)[pk] as string;
        const existing = mode === 'merge' ? await tbl.get(key) : undefined;
        if (!existing) {
          if (tableName === 'notifications' && (await db.notifications.where('key').equals((row as { key: string }).key).first())) {
            stats.skipped++;
            continue;
          }
          if (tableName === 'frequentProducts' && (await db.frequentProducts.where('nameKey').equals((row as { nameKey: string }).nameKey).first())) {
            stats.skipped++;
            continue;
          }
          await tbl.add(row);
          stats.added++;
        } else if (row.updatedAt && existing.updatedAt && row.updatedAt > existing.updatedAt) {
          await tbl.put(row);
          stats.updated++;
        } else stats.skipped++;
      }
      result.perTable[tableName] = stats;
      result.added += stats.added;
      result.updated += stats.updated;
      result.skipped += stats.skipped;
    }
    for (const m of fileMeta) {
      if (mode === 'merge' && (await db.files.get(m.id))) continue;
      const bytes = archive[`files/${m.id}`];
      if (!bytes) continue;
      const thumbBytes = archive[`files/${m.id}.thumb`];
      const { hasThumb: _h, ...meta } = m;
      await db.files.put({
        ...meta,
        blob: new Blob([bytes as BlobPart], { type: m.type }),
        thumb: thumbBytes ? new Blob([thumbBytes as BlobPart], { type: 'image/webp' }) : undefined,
      });
      result.files++;
    }
  });
  if (archive['prefs.json']) {
    const prefs = JSON.parse(strFromU8(archive['prefs.json']));
    usePrefs.getState().set({ ...PREF_DEFAULTS, ...prefs });
  }
  // Copias anteriores a las cuentas: crea la cuenta por defecto y asigna sus movimientos.
  await ensureFinanceIntegrity();
  return result;
}

/** Exporta una tabla como JSON legible (exportación por módulo). */
export async function exportTableJSON(tableName: string): Promise<Blob> {
  const rows = await db.table(tableName).toArray();
  return new Blob([JSON.stringify({ app: 'VITA', table: tableName, exportedAt: new Date().toISOString(), rows }, null, 2)], { type: 'application/json' });
}

export async function clearTables(tables: string[]) {
  await db.transaction('rw', tables.map((t) => db.table(t)), async () => {
    for (const t of tables) await db.table(t).clear();
  });
}

export async function deleteAllData() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
  });
}
