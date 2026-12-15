import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/database/db';
import { createRecord } from '@/database/repositories/base';
import { exportBackup, importBackup, readBackupManifest } from '@/services/backup';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('copias de seguridad .vita', () => {
  it('exporta e importa sin duplicar registros', async () => {
    await createRecord('notes', { title: 'Idea', content: 'Hola', type: 'text', pinned: 0, archived: 0 });
    await db.files.put({ id: 'f1', name: 'foto.jpg', type: 'image/jpeg', size: 3, blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), createdAt: new Date().toISOString() });
    await createRecord('memories', { title: 'Playa', date: '2026-07-01', photoIds: ['f1'] });

    const blob = await exportBackup({ files: true, prefs: true });
    const { manifest } = await readBackupManifest(blob);
    expect(manifest.app).toBe('VITA');
    expect(manifest.tables.notes).toBe(1);
    expect(manifest.files).toBe(1);

    // Combinar sobre los mismos datos: nada nuevo
    const merge = await importBackup(blob, 'merge');
    expect(merge.added).toBe(0);
    expect(await db.notes.count()).toBe(1);

    // Reemplazar tras borrar: se restaura todo, incluidos los archivos
    await Promise.all(db.tables.map((t) => t.clear()));
    const replace = await importBackup(blob, 'replace');
    expect(replace.added).toBeGreaterThanOrEqual(2);
    expect(await db.notes.count()).toBe(1);
    expect(await db.memories.count()).toBe(1);
    const f = await db.files.get('f1');
    expect(f?.size).toBe(3);
  });

  it('rechaza archivos que no son copias de VITA', async () => {
    await expect(readBackupManifest(new Blob(['no soy un zip']))).rejects.toThrow();
  });
});
