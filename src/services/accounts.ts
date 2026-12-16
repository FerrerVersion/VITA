import { format, subMonths, endOfMonth } from 'date-fns';
import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, Building2, HandCoins, Landmark, PiggyBank, Plane, SlidersHorizontal, User, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import { db } from '@/database/db';
import { defaultAccountRecord } from '@/database/migrations';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { uuid, nowISO } from '@/utils/id';
import { ME, signedAmount } from './finance';
import type { Account, AccountType, Settlement, Transaction, TransactionType, Transfer } from '@/types/entities';

// ——— Catálogos ———

export const ACCOUNT_TYPES: { value: AccountType; label: string; icon: LucideIcon; emoji: string; color: string }[] = [
  { value: 'personal', label: 'Personal', icon: User, emoji: '💳', color: '#4F7063' },
  { value: 'shared', label: 'Compartida', icon: Users, emoji: '🤝', color: '#8298C5' },
  { value: 'bank', label: 'Bancaria', icon: Building2, emoji: '🏦', color: '#5F95B5' },
  { value: 'cash', label: 'Efectivo', icon: Banknote, emoji: '💶', color: '#6E9E7A' },
  { value: 'savings', label: 'Ahorros', icon: PiggyBank, emoji: '🐷', color: '#E09BA8' },
  { value: 'travel', label: 'Viajes', icon: Plane, emoji: '✈️', color: '#5F95B5' },
  { value: 'custom', label: 'Personalizada', icon: Wallet, emoji: '✨', color: '#9A86C5' },
];
export const ACCOUNT_TYPE_BY_VALUE = Object.fromEntries(ACCOUNT_TYPES.map((t) => [t.value, t])) as Record<AccountType, (typeof ACCOUNT_TYPES)[number]>;

export const MOVEMENT_TYPES: { value: TransactionType; label: string; icon: LucideIcon; color: string }[] = [
  { value: 'income', label: 'Ingreso', icon: ArrowDownLeft, color: '#36A269' },
  { value: 'expense', label: 'Gasto', icon: ArrowUpRight, color: '#D65C5C' },
  { value: 'transfer', label: 'Transferencia', icon: ArrowLeftRight, color: '#8298C5' },
  { value: 'contribution', label: 'Aportación', icon: HandCoins, color: '#6E9E7A' },
  { value: 'withdrawal', label: 'Retirada', icon: Landmark, color: '#D08A5C' },
  { value: 'adjustment', label: 'Ajuste de saldo', icon: SlidersHorizontal, color: '#7D877F' },
];
export const MOVEMENT_TYPE_BY_VALUE = Object.fromEntries(MOVEMENT_TYPES.map((t) => [t.value, t])) as Record<TransactionType, (typeof MOVEMENT_TYPES)[number]>;

export const ACCOUNT_COLORS = ['#4F7063', '#78998C', '#8298C5', '#5F95B5', '#6B7FA8', '#9A86C5', '#B488B8', '#D07A8C', '#E09BA8', '#D08A5C', '#C9A15A', '#6E9E7A', '#2F3A35'];

// ——— Saldos ———

export function accountMap(accounts: Account[] | undefined) {
  return new Map((accounts ?? []).map((a) => [a.id, a]));
}

export function accountBalance(acc: Account, txs: Transaction[]): number {
  let b = acc.initialBalance ?? 0;
  for (const t of txs) if (t.accountId === acc.id) b += signedAmount(t);
  return b;
}

export function balancesByAccount(accounts: Account[], txs: Transaction[]): Map<string, number> {
  const out = new Map(accounts.map((a) => [a.id, a.initialBalance ?? 0]));
  for (const t of txs) if (t.accountId && out.has(t.accountId)) out.set(t.accountId, out.get(t.accountId)! + signedAmount(t));
  return out;
}

/** Saldo total de las cuentas incluidas en el balance general, en la moneda indicada. */
export function totalBalance(accounts: Account[], balances: Map<string, number>, currency: string) {
  let total = 0;
  let excludedOtherCurrency = 0;
  for (const a of accounts) {
    if (a.archived || !a.includeInTotal) continue;
    if (a.currency !== currency) {
      excludedOtherCurrency++;
      continue;
    }
    total += balances.get(a.id) ?? 0;
  }
  return { total, excludedOtherCurrency };
}

/** Saldo de una o varias cuentas al final de cada uno de los últimos N meses. */
export function balanceSeries(accounts: Account[], txs: Transaction[], months = 12, ref = new Date()) {
  const ids = new Set(accounts.map((a) => a.id));
  const initial = accounts.reduce((a, acc) => a + (acc.initialBalance ?? 0), 0);
  const own = txs.filter((t) => t.accountId && ids.has(t.accountId)).sort((a, b) => a.date.localeCompare(b.date));
  const out: { key: string; label: string; balance: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = subMonths(ref, i);
    const end = format(endOfMonth(d), 'yyyy-MM-dd');
    let bal = initial;
    for (const t of own) {
      if (t.date > end) break;
      bal += signedAmount(t);
    }
    out.push({ key: format(d, 'yyyy-MM'), label: format(d, 'MMM'), balance: bal });
  }
  return out;
}

/** Aportaciones y retiradas por titular en una cuenta (normalmente compartida). */
export function contributionsByPerson(account: Account, txs: Transaction[]) {
  const map = new Map<string, { contributed: number; withdrawn: number }>();
  for (const h of account.holders) map.set(h.personId, { contributed: 0, withdrawn: 0 });
  for (const t of txs) {
    if (t.accountId !== account.id) continue;
    const who = t.personId ?? ME;
    if (t.type === 'contribution') {
      const e = map.get(who) ?? { contributed: 0, withdrawn: 0 };
      e.contributed += t.amount;
      map.set(who, e);
    } else if (t.type === 'withdrawal') {
      const e = map.get(who) ?? { contributed: 0, withdrawn: 0 };
      e.withdrawn += t.amount;
      map.set(who, e);
    }
  }
  const total = [...map.values()].reduce((a, v) => a + v.contributed, 0);
  return {
    total,
    people: [...map.entries()].map(([personId, v]) => ({ personId, ...v, pct: total ? Math.round((v.contributed / total) * 1000) / 10 : 0, expectedShare: account.holders.find((h) => h.personId === personId)?.share ?? 0 })),
  };
}

// ——— Cuenta por defecto e integridad ———

/**
 * Garantiza que exista al menos una cuenta y una por defecto, y asigna una cuenta
 * a los movimientos que no la tengan (p. ej. al importar una copia antigua).
 */
export async function ensureFinanceIntegrity(): Promise<string> {
  return db.transaction('rw', db.accounts, db.transactions, async () => {
    let accounts = await db.accounts.toArray();
    if (!accounts.length) {
      const rec = defaultAccountRecord();
      await db.accounts.add(rec);
      accounts = [rec];
    }
    let def = accounts.find((a) => a.isDefault && !a.archived) ?? accounts.find((a) => !a.archived) ?? accounts[0];
    if (!def.isDefault) {
      await db.accounts.where('isDefault').equals(1).modify({ isDefault: 0 });
      await db.accounts.update(def.id, { isDefault: 1 });
      def = { ...def, isDefault: 1 };
    }
    const orphans = await db.transactions.filter((t) => !t.accountId && !(t.shared && !!t.payerId && t.payerId !== ME) && !t.transferId).toArray();
    for (const t of orphans) await db.transactions.update(t.id, { accountId: def.id, personId: t.personId ?? ME });
    return def.id;
  });
}

export async function getDefaultAccountId(): Promise<string> {
  const def = await db.accounts.where('isDefault').equals(1).first();
  if (def && !def.archived) return def.id;
  return ensureFinanceIntegrity();
}

export async function setDefaultAccount(id: string) {
  await db.transaction('rw', db.accounts, async () => {
    await db.accounts.where('isDefault').equals(1).modify({ isDefault: 0 });
    await db.accounts.update(id, { isDefault: 1, updatedAt: nowISO() });
  });
}

// ——— Cuentas ———

export type AccountInput = Omit<Account, 'id' | 'createdAt' | 'updatedAt' | 'archived' | 'isDefault'> & { id?: string; archived?: 0 | 1; isDefault?: 0 | 1 };

export function validateHolders(holders: Account['holders']) {
  if (!holders.length) throw new Error('Elige al menos un titular');
  const sum = holders.reduce((a, h) => a + h.share, 0);
  if (Math.abs(sum - 100) > 0.01) throw new Error(`Las participaciones suman ${Math.round(sum * 100) / 100} %, deben sumar 100 %`);
}

export async function saveAccount(input: AccountInput): Promise<string> {
  if (!input.name.trim()) throw new Error('Escribe un nombre para la cuenta');
  validateHolders(input.holders);
  if (input.id && (await db.accounts.get(input.id))) {
    await updateRecord('accounts', input.id, { ...input, name: input.name.trim() });
    return input.id;
  }
  const count = await db.accounts.count();
  const rec = await createRecord('accounts', { archived: 0, isDefault: count === 0 ? 1 : 0, order: count, ...input, name: input.name.trim() });
  return rec.id;
}

export async function setAccountArchived(id: string, archived: boolean) {
  await updateRecord('accounts', id, { archived: archived ? 1 : 0 });
  if (archived) {
    const acc = await db.accounts.get(id);
    if (acc?.isDefault) {
      const other = (await db.accounts.toArray()).find((a) => a.id !== id && !a.archived);
      if (other) await setDefaultAccount(other.id);
    }
  }
}

/**
 * Elimina una cuenta.
 * - Con `moveTo`: sus movimientos pasan a otra cuenta (las transferencias entre ambas se eliminan).
 * - Sin `moveTo`: se eliminan sus movimientos y las transferencias completas en las que participa.
 */
export async function deleteAccount(id: string, moveTo?: string) {
  await db.transaction('rw', [db.accounts, db.transactions, db.transfers, db.settlements, db.budgets, db.goals, db.savings], async () => {
    const transfers = await db.transfers.filter((t) => t.fromAccountId === id || t.toAccountId === id).toArray();
    for (const tr of transfers) {
      const other = tr.fromAccountId === id ? tr.toAccountId : tr.fromAccountId;
      if (moveTo && other !== moveTo) {
        await db.transfers.update(tr.id, { fromAccountId: tr.fromAccountId === id ? moveTo : tr.fromAccountId, toAccountId: tr.toAccountId === id ? moveTo : tr.toAccountId });
        await db.transactions.where('transferId').equals(tr.id).filter((t) => t.accountId === id).modify({ accountId: moveTo });
      } else {
        await db.transactions.where('transferId').equals(tr.id).delete();
        await db.transfers.delete(tr.id);
        if (tr.settlementId) await db.settlements.update(tr.settlementId, { transferId: undefined, fromAccountId: undefined, toAccountId: undefined });
      }
    }
    if (moveTo) await db.transactions.where('accountId').equals(id).modify({ accountId: moveTo });
    else await db.transactions.where('accountId').equals(id).delete();
    await db.settlements.filter((s) => s.fromAccountId === id || s.toAccountId === id).modify((s) => {
      if (s.fromAccountId === id) s.fromAccountId = moveTo;
      if (s.toAccountId === id) s.toAccountId = moveTo;
    });
    for (const t of [db.budgets, db.goals, db.savings] as const) await (t as typeof db.budgets).where('accountId').equals(id).modify({ accountId: moveTo });
    const wasDefault = (await db.accounts.get(id))?.isDefault;
    await db.accounts.delete(id);
    if (wasDefault) {
      const next = moveTo ? await db.accounts.get(moveTo) : (await db.accounts.toArray()).find((a) => !a.archived);
      if (next) await db.accounts.update(next.id, { isDefault: 1 });
    }
  });
}

// ——— Transferencias y aportaciones ———

export interface TransferInput {
  id?: string;
  kind?: Transfer['kind'];
  fromAccountId?: string;
  toAccountId?: string;
  amount: number;
  date: string;
  title?: string;
  notes?: string;
  personId?: string;
  settlementId?: string;
}

function validateTransfer(t: TransferInput) {
  if (!(t.amount > 0)) throw new Error('Introduce un importe mayor que 0');
  if (!t.fromAccountId && !t.toAccountId) throw new Error('Elige al menos una cuenta');
  if (t.fromAccountId && t.fromAccountId === t.toAccountId) throw new Error('La cuenta de origen y la de destino deben ser distintas');
  if ((t.kind ?? 'transfer') === 'transfer' && (!t.fromAccountId || !t.toAccountId)) throw new Error('Elige la cuenta de origen y la de destino');
}

const defaultTitle = (k: Transfer['kind']) => (k === 'contribution' ? 'Aportación' : k === 'settlement' ? 'Liquidación' : 'Transferencia');

/** Escribe la transferencia y sus dos patas. Debe llamarse dentro de una transacción de Dexie. */
async function writeTransfer(input: TransferInput): Promise<string> {
  validateTransfer(input);
  const kind = input.kind ?? 'transfer';
  const now = nowISO();
  const id = input.id ?? uuid();
  const existing = input.id ? await db.transfers.get(input.id) : undefined;
  const title = input.title?.trim() || defaultTitle(kind);
  const record: Transfer = {
    id, kind, fromAccountId: input.fromAccountId, toAccountId: input.toAccountId, amount: input.amount, date: input.date, title,
    notes: input.notes || undefined, personId: input.personId, settlementId: input.settlementId,
    createdAt: existing?.createdAt ?? now, updatedAt: now,
  };
  await db.transfers.put(record);
  await db.transactions.where('transferId').equals(id).delete();
  const base = { title, amount: input.amount, date: input.date, notes: input.notes || undefined, category: kind === 'contribution' ? 'Aportaciones' : 'Transferencias', transferId: id, personId: input.personId ?? ME, createdAt: now, updatedAt: now };
  if (input.fromAccountId) await db.transactions.add({ ...base, id: uuid(), type: 'transfer', flow: 'out', accountId: input.fromAccountId } as Transaction);
  if (input.toAccountId) await db.transactions.add({ ...base, id: uuid(), type: kind === 'contribution' ? 'contribution' : 'transfer', flow: 'in', accountId: input.toAccountId } as Transaction);
  return id;
}

/** Guarda una transferencia: el registro y sus dos patas en una única transacción de IndexedDB. */
export async function saveTransfer(input: TransferInput): Promise<string> {
  return db.transaction('rw', db.transfers, db.transactions, () => writeTransfer(input));
}

/** Aportación a una cuenta (normalmente compartida) desde otra cuenta de VITA o desde fuera. */
export const saveContribution = (input: Omit<TransferInput, 'kind'> & { personId: string; toAccountId: string }) => saveTransfer({ ...input, kind: 'contribution' });

export async function duplicateTransfer(id: string) {
  const t = await db.transfers.get(id);
  if (!t) return;
  return saveTransfer({ ...t, id: undefined, settlementId: undefined, title: `${t.title} (copia)` });
}

// ——— Liquidaciones ———

export interface SettlementInput {
  id?: string;
  fromId: string;
  toId: string;
  amount: number;
  date: string;
  notes?: string;
  fromAccountId?: string;
  toAccountId?: string;
}

/**
 * Registra una liquidación (completa o parcial). Si interviene alguna cuenta de VITA,
 * crea una transferencia vinculada en la misma transacción: mueve saldo sin contar como ingreso ni gasto.
 */
export async function saveSettlement(input: SettlementInput): Promise<string> {
  if (!input.fromId || !input.toId || input.fromId === input.toId) throw new Error('Elige dos personas distintas');
  if (!(input.amount > 0)) throw new Error('Introduce un importe mayor que 0');
  if (input.fromAccountId && input.fromAccountId === input.toAccountId) throw new Error('Las cuentas deben ser distintas');
  return db.transaction('rw', db.settlements, db.transfers, db.transactions, async () => {
    const now = nowISO();
    const id = input.id ?? uuid();
    const prev = input.id ? await db.settlements.get(input.id) : undefined;
    let transferId = prev?.transferId;
    if (input.fromAccountId || input.toAccountId) {
      transferId = await writeTransfer({ id: transferId, kind: 'settlement', fromAccountId: input.fromAccountId, toAccountId: input.toAccountId, amount: input.amount, date: input.date, title: 'Liquidación de deuda', notes: input.notes, personId: input.fromId, settlementId: id });
    } else if (transferId) {
      await db.transactions.where('transferId').equals(transferId).delete();
      await db.transfers.delete(transferId);
      transferId = undefined;
    }
    const rec: Settlement = { id, fromId: input.fromId, toId: input.toId, amount: input.amount, date: input.date, notes: input.notes || undefined, fromAccountId: input.fromAccountId, toAccountId: input.toAccountId, transferId, createdAt: prev?.createdAt ?? now, updatedAt: now };
    await db.settlements.put(rec);
    return id;
  });
}
