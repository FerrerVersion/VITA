import { Select } from '@/components/ui/Field';
import { usePeople } from '@/services/people';
import type { FinanceData } from '@/features/finances/data';

export type Scope = { kind: 'all' } | { kind: 'account'; id: string } | { kind: 'holder'; id: string } | { kind: 'shared' };

/** Movimientos (importes completos) de la cuenta, titular o grupo elegido. */
export function applyScope(data: FinanceData, s: Scope) {
  if (s.kind === 'all') return data.txs;
  const ids = new Set(
    data.accounts
      .filter((a) => (s.kind === 'account' ? a.id === s.id : s.kind === 'shared' ? a.holders.length > 1 || a.type === 'shared' : a.holders.some((h) => h.personId === s.id)))
      .map((a) => a.id),
  );
  return data.txs.filter((t) => !!t.accountId && ids.has(t.accountId));
}

export function ScopeFilter({ data, value, onChange }: { data: FinanceData; value: Scope; onChange: (s: Scope) => void }) {
  const people = usePeople();
  const holders = [...new Set(data.accounts.flatMap((a) => a.holders.map((h) => h.personId)))];
  const options = [
    { value: 'all', label: 'Todas (tu parte)' },
    ...(data.accounts.some((a) => a.holders.length > 1 || a.type === 'shared') ? [{ value: 'shared', label: 'Cuentas compartidas' }] : []),
    ...data.accounts.filter((a) => !a.archived).map((a) => ({ value: `account:${a.id}`, label: `Cuenta: ${a.name}` })),
    ...(holders.length > 1 ? holders.map((h) => ({ value: `holder:${h}`, label: `Titular: ${people.name(h)}` })) : []),
  ];
  const current = value.kind === 'all' || value.kind === 'shared' ? value.kind : `${value.kind}:${value.id}`;
  return (
    <Select
      aria-label="Ámbito"
      value={current}
      onChange={(e) => {
        const v = e.target.value;
        if (v === 'all' || v === 'shared') onChange({ kind: v });
        else {
          const [kind, id] = v.split(':');
          onChange({ kind: kind as 'account' | 'holder', id });
        }
      }}
      options={options}
      className="h-10 w-auto max-w-full text-sm"
    />
  );
}
