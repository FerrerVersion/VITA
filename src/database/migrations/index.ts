import type Dexie from 'dexie';
import type { Transaction } from 'dexie';
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3 } from '../schema';
import { uuid, nowISO } from '@/utils/id';

/** Versión actual de la base de datos (incrementar al añadir una migración). */
export const DB_VERSION = 3;

/** Moneda elegida en preferencias (localStorage), para la cuenta creada en la migración. */
function preferredCurrency(): string {
  try {
    return JSON.parse(localStorage.getItem('vita-prefs') || '{}')?.state?.currency || 'EUR';
  } catch {
    return 'EUR';
  }
}

export function defaultAccountRecord(currency = preferredCurrency()) {
  const now = nowISO();
  return {
    id: uuid(),
    name: 'Cuenta principal',
    description: 'Cuenta creada automáticamente para tus movimientos',
    icon: '💳',
    color: '#4F7063',
    initialBalance: 0,
    openedAt: now.slice(0, 10),
    type: 'personal' as const,
    holders: [{ personId: 'me', share: 100 }],
    currency,
    includeInTotal: 1 as const,
    archived: 0 as const,
    isDefault: 1 as const,
    order: 0,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * v1 → v2: cuentas económicas.
 * Crea la «Cuenta principal» y le asigna todos los movimientos anteriores, sin tocar importes.
 * Los gastos compartidos que pagó otra persona no salieron de ninguna cuenta tuya: quedan sin cuenta
 * («pagado fuera de VITA») para no alterar tus saldos.
 */
export async function migrateToAccounts(tx: Transaction) {
  const txs = tx.table('transactions');
  const count = await txs.count();
  const accounts = tx.table('accounts');
  if ((await accounts.count()) > 0) return;
  const account = defaultAccountRecord();
  if (count === 0) return; // instalación sin movimientos: la cuenta se crea al usarla por primera vez
  await accounts.add(account);
  await txs.toCollection().modify((t: Record<string, unknown>) => {
    const paidByOther = t.shared && t.payerId && t.payerId !== 'me';
    if (!t.accountId && !paidByOther) t.accountId = account.id;
    if (!t.personId) t.personId = t.shared ? (t.payerId ?? 'me') : 'me';
  });
}

/**
 * Registro de migraciones. Para evolucionar el esquema:
 *   db.version(N).stores({...cambios}).upgrade(tx => ...)
 * Las versiones anteriores se conservan para que Dexie pueda migrar datos existentes.
 */
export function applyMigrations(db: Dexie) {
  db.version(1).stores(SCHEMA_V1);
  db.version(2).stores(SCHEMA_V2).upgrade(migrateToAccounts);
  // v3: solo tablas e índices nuevos; los registros existentes no cambian.
  db.version(3).stores(SCHEMA_V3);
}
