import { useEffect, useState } from 'react';
import { db } from '@/database/db';
import { uuid, nowISO } from '@/utils/id';
import { isCompressibleImage, processImage } from './images';
import type { FileRecord } from '@/types/entities';

export class StorageError extends Error {}

function friendlyError(e: unknown): Error {
  const name = (e as { name?: string })?.name;
  if (name === 'QuotaExceededError' || name === 'DatabaseClosedError')
    return new StorageError('No queda espacio suficiente en el dispositivo para guardar este archivo.');
  return e instanceof Error ? e : new Error('No se pudo guardar el archivo.');
}

/** Guarda un archivo (foto o documento) como Blob en IndexedDB. Comprime fotografías. */
export async function saveFile(file: File | Blob, name?: string): Promise<string> {
  const id = uuid();
  const fileName = name ?? (file instanceof File ? file.name : 'archivo');
  try {
    let rec: FileRecord = { id, name: fileName, type: file.type || 'application/octet-stream', size: file.size, blob: file, createdAt: nowISO() };
    if (isCompressibleImage(file.type)) {
      try {
        const img = await processImage(file);
        rec = { ...rec, blob: img.blob, thumb: img.thumb, size: img.blob.size, type: img.blob.type || file.type, width: img.width, height: img.height };
      } catch {
        /* Si el navegador no puede decodificarla (p. ej. HEIC), se guarda el original. */
      }
    }
    await db.files.add(rec);
    return id;
  } catch (e) {
    throw friendlyError(e);
  }
}

export async function saveFiles(files: FileList | File[]): Promise<string[]> {
  const ids: string[] = [];
  for (const f of Array.from(files)) ids.push(await saveFile(f));
  return ids;
}

const urlCache = new Map<string, { url: string; refs: number }>();

function acquire(key: string, blob: Blob): string {
  const hit = urlCache.get(key);
  if (hit) {
    hit.refs++;
    return hit.url;
  }
  const url = URL.createObjectURL(blob);
  urlCache.set(key, { url, refs: 1 });
  return url;
}

function release(key: string) {
  const hit = urlCache.get(key);
  if (!hit) return;
  hit.refs--;
  if (hit.refs <= 0) {
    // Se libera con retraso para permitir transiciones.
    setTimeout(() => {
      const again = urlCache.get(key);
      if (again && again.refs <= 0) {
        URL.revokeObjectURL(again.url);
        urlCache.delete(key);
      }
    }, 3000);
  }
}

/** Devuelve una URL de objeto para un archivo guardado (miniatura si se pide y existe). */
export function useFileUrl(id: string | undefined | null, variant: 'thumb' | 'full' = 'full', enabled = true) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id || !enabled) return;
    let cancelled = false;
    let key: string | null = null;
    db.files.get(id).then((rec) => {
      if (cancelled || !rec) return;
      const blob = variant === 'thumb' && rec.thumb ? rec.thumb : rec.blob;
      key = `${id}:${variant === 'thumb' && rec.thumb ? 't' : 'f'}`;
      setUrl(acquire(key, blob));
    });
    return () => {
      cancelled = true;
      if (key) release(key);
      setUrl(null);
    };
  }, [id, variant, enabled]);
  return url;
}

export async function getFileMeta(id: string) {
  const f = await db.files.get(id);
  if (!f) return null;
  return { name: f.name, type: f.type, size: f.size };
}

/** Todas las referencias a archivos desde cualquier registro. */
export async function collectFileReferences(): Promise<Map<string, string>> {
  const refs = new Map<string, string>();
  const add = (id: unknown, table: string) => {
    if (typeof id === 'string' && id) refs.set(id, table);
  };
  const scan = (rec: Record<string, unknown>, table: string) => {
    for (const key of ['photoIds', 'receiptIds']) {
      const v = rec[key];
      if (Array.isArray(v)) v.forEach((x) => add(x, table));
    }
    for (const key of ['photoId', 'fileId', 'coverId', 'invoiceFileId', 'manualFileId']) add(rec[key], table);
  };
  for (const t of db.tables) {
    if (t.name === 'files' || t.name === 'notifications' || t.name === 'activity') continue;
    await t.each((rec: Record<string, unknown>) => {
      // La papelera guarda instantáneas: sus archivos no son huérfanos mientras se puedan restaurar.
      if (t.name === 'trash') {
        for (const rows of Object.values((rec.snapshot ?? {}) as Record<string, Record<string, unknown>[]>)) rows.forEach((r) => scan(r, 'trash'));
        return;
      }
      scan(rec, t.name);
    });
  }
  return refs;
}

export async function findOrphanFiles() {
  const refs = await collectFileReferences();
  const orphans: { id: string; size: number }[] = [];
  await db.files.each((f) => {
    if (!refs.has(f.id)) orphans.push({ id: f.id, size: f.size + (f.thumb?.size ?? 0) });
  });
  return orphans;
}

export async function deleteOrphanFiles() {
  const orphans = await findOrphanFiles();
  await db.files.bulkDelete(orphans.map((o) => o.id));
  return orphans;
}

export async function storageEstimate() {
  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : {};
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  return { usage: est.usage ?? 0, quota: est.quota ?? 0, persisted };
}

export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  return navigator.storage.persist();
}
