import { beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { db, VitaDB } from '@/database/db';
import { SCHEMA_V1 } from '@/database/schema';
import { DB_VERSION } from '@/database/migrations';
import { createRecord, removeRecords, restoreSnapshot } from '@/database/repositories/base';
import {
  accountBalance, balancesByAccount, contributionsByPerson, deleteAccount, ensureFinanceIntegrity, saveAccount, saveContribution, saveSettlement, saveTransfer, totalBalance,
} from '@/services/accounts';
import { computeDebts, ME, summarize, summarizeAccounts } from '@/services/finance';
import { buildPeople, linkContactToProfile } from '@/services/people';
import { saveProfile } from '@/services/profile';
import type { Account, Transaction } from '@/types/entities';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const account = (p: Partial<Parameters<typeof saveAccount>[0]> = {}) =>
  saveAccount({ name: 'Cuenta', color: '#4F7063', initialBalance: 0, openedAt: '2026-01-01', type: 'personal', holders: [{ personId: ME, share: 100 }], currency: 'EUR', includeInTotal: 1, ...p });

const all = async () => {
  const [txs, accounts, settlements] = await Promise.all([db.transactions.toArray(), db.accounts.toArray(), db.settlements.toArray()]);
  return { txs, accounts, settlements, map: new Map(accounts.map((a) => [a.id, a])) };
};

describe('migración a cuentas (v1 → v2)', () => {
  it('conserva los movimientos y los asigna a una cuenta inicial sin alterar importes', async () => {
    const name = 'vita-migration-test';
    await Dexie.delete(name);
    const old = new Dexie(name);
    old.version(1).stores(SCHEMA_V1);
    await old.open();
    await old.table('transactions').bulkAdd([
      { id: 'a', type: 'expense', title: 'Super', amount: 4550, date: '2026-01-02', category: 'Alimentación', createdAt: '', updatedAt: '' },
      { id: 'b', type: 'income', title: 'Nómina', amount: 200000, date: '2026-01-01', category: 'Nómina', createdAt: '', updatedAt: '' },
      { id: 'c', type: 'expense', title: 'Cena', amount: 6000, date: '2026-01-03', category: 'Ocio', shared: true, payerId: 'eva', splits: [{ personId: ME, amount: 3000 }, { personId: 'eva', amount: 3000 }], createdAt: '', updatedAt: '' },
    ]);
    await old.table('settlements').add({ id: 's', fromId: ME, toId: 'eva', amount: 1000, date: '2026-01-04', createdAt: '', updatedAt: '' });
    old.close();

    const migrated = new VitaDB(name);
    await migrated.open();
    expect(migrated.verno).toBe(DB_VERSION);
    const accounts = await migrated.accounts.toArray();
    expect(accounts).toHaveLength(1);
    expect(accounts[0].isDefault).toBe(1);
    const txs = await migrated.transactions.toArray();
    expect(txs.map((t) => t.amount).sort()).toEqual([200000, 4550, 6000].sort());
    expect(txs.find((t) => t.id === 'a')?.accountId).toBe(accounts[0].id);
    expect(txs.find((t) => t.id === 'b')?.accountId).toBe(accounts[0].id);
    // Pagado por otra persona con su dinero: no sale de tus cuentas.
    expect(txs.find((t) => t.id === 'c')?.accountId).toBeUndefined();
    expect(await migrated.settlements.count()).toBe(1);
    expect(accountBalance(accounts[0], txs)).toBe(200000 - 4550);
    migrated.close();
    await Dexie.delete(name);
  });

  it('crea la cuenta por defecto y asigna movimientos huérfanos (copias antiguas)', async () => {
    await db.transactions.add({ id: 'x', type: 'expense', title: 'Café', amount: 150, date: '2026-01-01', category: 'Ocio', createdAt: '', updatedAt: '' } as Transaction);
    const id = await ensureFinanceIntegrity();
    expect((await db.transactions.get('x'))?.accountId).toBe(id);
    expect(await ensureFinanceIntegrity()).toBe(id); // idempotente
    expect(await db.accounts.count()).toBe(1);
  });
});

describe('cuentas y saldos', () => {
  it('los ingresos y gastos actualizan solo su cuenta', async () => {
    const jorge = await account({ name: 'Jorge', initialBalance: 10000 });
    const ahorro = await account({ name: 'Ahorros', type: 'savings', initialBalance: 50000, includeInTotal: 0 });
    await createRecord('transactions', { type: 'income', title: 'Nómina', amount: 150000, date: '2026-02-01', category: 'Nómina', accountId: jorge });
    await createRecord('transactions', { type: 'expense', title: 'Super', amount: 3000, date: '2026-02-02', category: 'Alimentación', accountId: jorge });
    await createRecord('transactions', { type: 'adjustment', flow: 'out', title: 'Ajuste', amount: 500, date: '2026-02-03', category: 'Ajustes', accountId: ahorro });
    const { txs, accounts } = await all();
    const b = balancesByAccount(accounts, txs);
    expect(b.get(jorge)).toBe(10000 + 150000 - 3000);
    expect(b.get(ahorro)).toBe(50000 - 500);
    // El ajuste no cuenta como gasto y la cuenta excluida no suma al total.
    expect(summarizeAccounts(txs).expense).toBe(3000);
    expect(totalBalance(accounts, b, 'EUR').total).toBe(157000);
  });

  it('valida que las participaciones sumen 100 %', async () => {
    await expect(account({ holders: [{ personId: ME, share: 60 }, { personId: 'eva', share: 30 }] })).rejects.toThrow(/100/);
  });
});

describe('transferencias', () => {
  it('mueven dinero entre cuentas sin contar como ingreso ni gasto, y se editan y borran juntas', async () => {
    const a = await account({ name: 'A', initialBalance: 10000 });
    const b = await account({ name: 'B' });
    const id = await saveTransfer({ fromAccountId: a, toAccountId: b, amount: 2500, date: '2026-03-01' });
    let { txs, accounts } = await all();
    expect(txs).toHaveLength(2);
    expect(balancesByAccount(accounts, txs).get(a)).toBe(7500);
    expect(balancesByAccount(accounts, txs).get(b)).toBe(2500);
    expect(summarize(txs)).toMatchObject({ income: 0, expense: 0 });

    await saveTransfer({ id, fromAccountId: a, toAccountId: b, amount: 4000, date: '2026-03-01' });
    ({ txs, accounts } = await all());
    expect(txs).toHaveLength(2); // sin duplicar patas
    expect(balancesByAccount(accounts, txs).get(a)).toBe(6000);
    expect(balancesByAccount(accounts, txs).get(b)).toBe(4000);

    // Borrar una pata elimina la transferencia completa; deshacer la recupera.
    const snap = await removeRecords('transactions', [txs[0].id]);
    expect(await db.transactions.count()).toBe(0);
    expect(await db.transfers.count()).toBe(0);
    await restoreSnapshot(snap);
    expect(await db.transactions.count()).toBe(2);
    expect(await db.transfers.count()).toBe(1);
  });

  it('rechaza origen y destino iguales sin escribir nada', async () => {
    const a = await account();
    await expect(saveTransfer({ fromAccountId: a, toAccountId: a, amount: 100, date: '2026-03-01' })).rejects.toThrow();
    expect(await db.transfers.count()).toBe(0);
    expect(await db.transactions.count()).toBe(0);
  });
});

describe('gastos compartidos y deudas', () => {
  it('Cena 100 € pagada por Jorge desde su cuenta al 50 %: Eva debe 50 € a Jorge y el gasto se descuenta una vez', async () => {
    const jorge = await account({ name: 'Jorge', initialBalance: 20000 });
    await createRecord('transactions', { type: 'expense', title: 'Cena', amount: 10000, date: '2026-04-01', category: 'Ocio', accountId: jorge, payerId: ME, personId: ME, shared: true, splitMode: 'equal', splits: [{ personId: ME, amount: 5000 }, { personId: 'eva', amount: 5000 }] });
    const { txs, accounts, settlements, map } = await all();
    expect(balancesByAccount(accounts, txs).get(jorge)).toBe(10000);
    const debts = computeDebts(txs, settlements, map).filter((d) => d.amount);
    expect(debts).toEqual([expect.objectContaining({ fromId: 'eva', toId: ME, amount: 5000 })]);
    expect(summarize(txs).expense).toBe(5000); // tu parte
  });

  it('pagado desde una cuenta compartida 60/40 compensa según participación, sin deudas incorrectas', async () => {
    const shared = await account({ name: 'Compartida', type: 'shared', holders: [{ personId: ME, share: 60 }, { personId: 'eva', share: 40 }] });
    // Gasto al 60/40: coincide con la participación ⇒ nadie debe nada.
    await createRecord('transactions', { type: 'expense', title: 'Luz', amount: 10000, date: '2026-04-02', category: 'Vivienda', accountId: shared, shared: true, splitMode: 'percent', splits: [{ personId: ME, amount: 6000 }, { personId: 'eva', amount: 4000 }] });
    let { txs, settlements, map } = await all();
    expect(computeDebts(txs, settlements, map).filter((d) => d.amount)).toEqual([]);
    // Gasto a partes iguales desde la cuenta 60/40: yo puse 60, me tocan 50 ⇒ Eva me debe 10.
    await createRecord('transactions', { type: 'expense', title: 'Cena', amount: 10000, date: '2026-04-03', category: 'Ocio', accountId: shared, shared: true, splitMode: 'equal', splits: [{ personId: ME, amount: 5000 }, { personId: 'eva', amount: 5000 }] });
    ({ txs, settlements, map } = await all());
    expect(computeDebts(txs, settlements, map).filter((d) => d.amount)).toEqual([expect.objectContaining({ fromId: 'eva', toId: ME, amount: 1000 })]);
  });

  it('liquidación parcial con cuentas: crea una transferencia vinculada y reduce la deuda', async () => {
    const jorge = await account({ name: 'Jorge' });
    const eva = await account({ name: 'Eva', holders: [{ personId: 'eva', share: 100 }], initialBalance: 10000 });
    await createRecord('transactions', { type: 'expense', title: 'Cena', amount: 10000, date: '2026-04-01', category: 'Ocio', accountId: jorge, payerId: ME, shared: true, splitMode: 'equal', splits: [{ personId: ME, amount: 5000 }, { personId: 'eva', amount: 5000 }] });
    const sid = await saveSettlement({ fromId: 'eva', toId: ME, amount: 2000, date: '2026-04-05', fromAccountId: eva, toAccountId: jorge });
    let { txs, accounts, settlements, map } = await all();
    const b = balancesByAccount(accounts, txs);
    expect(b.get(eva)).toBe(8000);
    expect(b.get(jorge)).toBe(-10000 + 2000);
    expect(summarize(txs)).toMatchObject({ income: 0, expense: 5000 }); // sin ingresos duplicados
    expect(computeDebts(txs, settlements, map).find((d) => d.fromId === 'eva')?.amount).toBe(3000);
    // Borrar la liquidación borra también su transferencia.
    await removeRecords('settlements', [sid]);
    ({ txs, accounts, settlements, map } = await all());
    expect(await db.transfers.count()).toBe(0);
    expect(txs).toHaveLength(1);
    expect(computeDebts(txs, settlements, map).find((d) => d.fromId === 'eva')?.amount).toBe(5000);
  });
});

describe('aportaciones', () => {
  it('aportación desde otra cuenta de VITA y externa, sin contar dos veces', async () => {
    const mine = await account({ name: 'Mía', initialBalance: 50000 });
    const shared = await account({ name: 'Común', type: 'shared', holders: [{ personId: ME, share: 50 }, { personId: 'eva', share: 50 }] });
    await saveContribution({ fromAccountId: mine, toAccountId: shared, amount: 30000, date: '2026-05-01', personId: ME });
    await saveContribution({ toAccountId: shared, amount: 20000, date: '2026-05-01', personId: 'eva' });
    const { txs, accounts } = await all();
    const b = balancesByAccount(accounts, txs);
    expect(b.get(mine)).toBe(20000);
    expect(b.get(shared)).toBe(50000);
    expect(totalBalance(accounts, b, 'EUR').total).toBe(70000); // 50.000 iniciales + 20.000 externos de Eva
    expect(summarize(txs)).toMatchObject({ income: 0, expense: 0 });
    const c = contributionsByPerson(accounts.find((a) => a.id === shared) as Account, txs);
    expect(c.total).toBe(50000);
    expect(c.people.find((p) => p.personId === ME)).toMatchObject({ contributed: 30000, pct: 60 });
    expect(c.people.find((p) => p.personId === 'eva')).toMatchObject({ contributed: 20000, pct: 40 });
  });
});

describe('eliminar cuentas', () => {
  it('mover movimientos a otra cuenta conserva los saldos', async () => {
    const a = await account({ name: 'A' });
    const b = await account({ name: 'B' });
    await createRecord('transactions', { type: 'income', title: 'x', amount: 1000, date: '2026-01-01', category: 'Otros', accountId: a });
    await deleteAccount(a, b);
    const { txs, accounts } = await all();
    expect(accounts).toHaveLength(1);
    expect(balancesByAccount(accounts, txs).get(b)).toBe(1000);
  });
});

describe('personas', () => {
  it('el perfil sustituye a «Yo» y el nombre se resuelve siempre por id', async () => {
    let people = buildPeople({ id: 'me', name: '', createdAt: '', updatedAt: '' } as never, []);
    expect(people.name(ME)).toBe('Tú');
    people = buildPeople({ id: 'me', name: 'Jorge', createdAt: '', updatedAt: '' } as never, []);
    expect(people.name(ME)).toBe('Jorge');
  });

  it('vincular un contacto con el perfil evita duplicados en gastos, cuentas y liquidaciones', async () => {
    await saveProfile({ name: 'Jorge' });
    const c = await createRecord('contacts', { name: 'Jorge' });
    const acc = await account({ holders: [{ personId: ME, share: 50 }, { personId: c.id, share: 50 }] });
    await createRecord('transactions', { type: 'expense', title: 'Cena', amount: 1000, date: '2026-01-01', category: 'Ocio', accountId: acc, shared: true, payerId: c.id, splits: [{ personId: ME, amount: 500 }, { personId: c.id, amount: 500 }], contactIds: [c.id] });
    await createRecord('settlements', { fromId: c.id, toId: 'eva', amount: 100, date: '2026-01-02' });
    await linkContactToProfile(c.id);
    const tx = (await db.transactions.toArray())[0];
    expect(tx.payerId).toBe(ME);
    expect(tx.splits).toEqual([{ personId: ME, amount: 1000 }]);
    expect(tx.contactIds).toEqual([]);
    expect((await db.accounts.get(acc))?.holders).toEqual([{ personId: ME, share: 100 }]);
    expect((await db.settlements.toArray())[0].fromId).toBe(ME);
    const people = buildPeople((await db.profile.get('me'))!, await db.contacts.toArray());
    expect(people.people.map((p) => p.id)).toEqual([ME]); // el contacto ya no aparece aparte
  });
});
