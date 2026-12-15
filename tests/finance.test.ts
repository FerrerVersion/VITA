import { describe, expect, it } from 'vitest';
import { computeSplits, sharedBalances, summarize, ME } from '@/services/finance';
import type { Settlement, Transaction } from '@/types/entities';

const base = { createdAt: '', updatedAt: '', category: 'Ocio', date: '2026-01-10' };
const tx = (p: Partial<Transaction>): Transaction => ({ id: Math.random().toString(), type: 'expense', title: 't', amount: 0, ...base, ...p }) as Transaction;

describe('finanzas', () => {
  it('reparte gastos compartidos en los tres modos', () => {
    expect(computeSplits(1000, 'equal', [{ personId: ME }, { personId: 'ana' }]).map((s) => s.amount)).toEqual([500, 500]);
    expect(computeSplits(1000, 'percent', [{ personId: ME, value: 70 }, { personId: 'ana', value: 30 }]).map((s) => s.amount)).toEqual([700, 300]);
    expect(computeSplits(1000, 'amount', [{ personId: ME, value: 400 }, { personId: 'ana', value: 600 }]).map((s) => s.amount)).toEqual([400, 600]);
  });
  it('calcula saldos con contactos y aplica liquidaciones', () => {
    const txs = [
      tx({ amount: 1000, shared: true, payerId: ME, splits: [{ personId: ME, amount: 500 }, { personId: 'ana', amount: 500 }] }),
      tx({ amount: 600, shared: true, payerId: 'ana', splits: [{ personId: ME, amount: 300 }, { personId: 'ana', amount: 300 }] }),
    ];
    expect(sharedBalances(txs, []).get('ana')).toBe(200); // Ana me debe 2 €
    const settle: Settlement[] = [{ id: 's', fromId: 'ana', toId: ME, amount: 200, date: '2026-01-11', createdAt: '', updatedAt: '' } as Settlement];
    expect(sharedBalances(txs, settle).get('ana')).toBe(0);
  });
  it('en el resumen solo cuenta mi parte de los gastos compartidos', () => {
    const s = summarize([
      tx({ type: 'income', amount: 200000 }),
      tx({ amount: 1000, shared: true, payerId: ME, splits: [{ personId: ME, amount: 500 }, { personId: 'ana', amount: 500 }] }),
      tx({ amount: 2500 }),
    ]);
    expect(s.expense).toBe(3000);
    expect(s.income).toBe(200000);
    expect(s.balance).toBe(197000);
  });
});
