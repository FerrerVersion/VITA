import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { accountMap, balancesByAccount } from '@/services/accounts';
import { computeDebts, myDebtPosition } from '@/services/finance';

/** Todo lo necesario para la economía, leído en vivo de IndexedDB. */
export function useFinanceData() {
  const raw = useLiveQuery(async () => {
    const [txs, accounts, settlements, transfers] = await Promise.all([db.transactions.toArray(), db.accounts.toArray(), db.settlements.toArray(), db.transfers.toArray()]);
    return { txs, accounts, settlements, transfers };
  }, []);
  return useMemo(() => {
    if (!raw) return undefined;
    const accounts = [...raw.accounts].sort((a, b) => a.archived - b.archived || (b.isDefault ?? 0) - (a.isDefault ?? 0) || (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
    const accMap = accountMap(accounts);
    const balances = balancesByAccount(accounts, raw.txs);
    const debts = computeDebts(raw.txs, raw.settlements, accMap);
    const transferMap = new Map(raw.transfers.map((t) => [t.id, t]));
    return { ...raw, accounts, accMap, balances, debts, position: myDebtPosition(debts), transferMap };
  }, [raw]);
}

export type FinanceData = NonNullable<ReturnType<typeof useFinanceData>>;

/** Movimientos que cuentan para el usuario: los de cuentas incluidas en el balance y los pagados fuera de VITA. */
export function personalScope(data: FinanceData) {
  return data.txs.filter((t) => !t.accountId || data.accMap.get(t.accountId)?.includeInTotal !== 0);
}
