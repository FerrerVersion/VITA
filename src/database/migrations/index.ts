import type Dexie from 'dexie';
import { SCHEMA_V1 } from '../schema';

/** Versión actual de la base de datos (incrementar al añadir una migración). */
export const DB_VERSION = 1;

/**
 * Registro de migraciones. Para evolucionar el esquema:
 *   db.version(2).stores({...cambios}).upgrade(tx => ...)
 * Las versiones anteriores se conservan para que Dexie pueda migrar datos existentes.
 */
export function applyMigrations(db: Dexie) {
  db.version(1).stores(SCHEMA_V1);
}
