import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, Input, Segmented } from '@/components/ui/Field';
import { CategorySelect, ContactSelect, ContactsPicker, useContacts } from '@/components/shared/Pickers';
import { toast } from '@/components/ui/Toast';
import { saveRecord } from '@/database/repositories/base';
import { computeSplits, ME } from '@/services/finance';
import { centsToInput, formatMoney, toCents } from '@/utils/money';
import { EXPENSE_CATEGORIES } from '@/constants/options';
import { todayISO } from '@/utils/dates';
import type { Transaction } from '@/types/entities';

/** Formulario de gasto compartido: quién paga, participantes y reparto (50 %, porcentajes o cantidades). */
export function SharedExpenseForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Partial<Transaction> }) {
  const contacts = useContacts();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState('Alimentación');
  const [payer, setPayer] = useState<string>(ME);
  const [people, setPeople] = useState<string[]>([ME]);
  const [mode, setMode] = useState<'equal' | 'percent' | 'amount'>('equal');
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? '');
    setAmount(initial?.amount ? centsToInput(initial.amount) : '');
    setDate(initial?.date ?? todayISO());
    setCategory(initial?.category ?? 'Alimentación');
    setPayer(initial?.payerId ?? ME);
    setPeople(initial?.splits?.map((s) => s.personId) ?? [ME]);
    setMode(initial?.splitMode ?? 'equal');
    const total = initial?.amount ?? 0;
    setValues(
      Object.fromEntries(
        (initial?.splits ?? []).map((s) => [s.personId, initial?.splitMode === 'percent' ? String(total ? Math.round((s.amount / total) * 10000) / 100 : 0) : centsToInput(s.amount)]),
      ),
    );
    setError('');
  }, [open, initial]);

  const total = toCents(amount);
  const splits = useMemo(() => {
    const ppl = people.map((p) => ({ personId: p, value: mode === 'percent' ? Number((values[p] ?? '0').replace(',', '.')) : mode === 'amount' ? toCents(values[p] ?? '0') : undefined }));
    return computeSplits(total, mode, ppl);
  }, [people, mode, values, total]);
  const sum = splits.reduce((a, s) => a + s.amount, 0);
  const pctSum = people.reduce((a, p) => a + Number((values[p] ?? '0').replace(',', '.')), 0);
  const name = (id: string) => (id === ME ? 'Yo' : (contacts.find((c) => c.id === id)?.name ?? '—'));

  const save = async () => {
    if (!title.trim()) return setError('Indica un concepto');
    if (total <= 0) return setError('Introduce un importe mayor que 0');
    if (people.length < 2) return setError('Selecciona al menos dos participantes');
    if (mode === 'percent' && Math.abs(pctSum - 100) > 0.01) return setError(`Los porcentajes suman ${pctSum} %, deben sumar 100 %`);
    if (mode === 'amount' && sum !== total) return setError(`Las cantidades suman ${formatMoney(sum)}, deben sumar ${formatMoney(total)}`);
    await saveRecord('transactions', { ...(initial ?? {}), type: 'expense', title: title.trim(), amount: total, date, category, shared: true, payerId: payer, splitMode: mode, splits, contactIds: people.filter((p) => p !== ME) });
    toast.success(initial?.id ? 'Gasto compartido actualizado' : 'Gasto compartido registrado');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Editar gasto compartido' : 'Gasto compartido'} size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Importe total" className="sm:col-span-1">
          <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0,00" trailing="€" data-autofocus />
        </Field>
        <Field label="Concepto">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Cena de grupo" />
        </Field>
        <Field label="Fecha">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Categoría">
          <CategorySelect scope="expense" base={EXPENSE_CATEGORIES} value={category} onChange={setCategory} />
        </Field>
        <Field label="¿Quién ha pagado?" className="sm:col-span-2">
          <ContactSelect value={payer} onChange={(v) => setPayer(v ?? ME)} placeholder="Yo" />
        </Field>
        <Field label="Participantes" className="sm:col-span-2" hint={contacts.length ? undefined : 'Añade personas en el módulo «Personas» para compartir gastos.'}>
          <ContactsPicker value={people} onChange={setPeople} includeMe />
        </Field>
        <Field label="Reparto" className="sm:col-span-2">
          <Segmented value={mode} onChange={setMode} options={[{ value: 'equal', label: 'A partes iguales' }, { value: 'percent', label: 'Porcentajes' }, { value: 'amount', label: 'Cantidades' }]} />
        </Field>
        <div className="space-y-2 sm:col-span-2">
          {people.map((p, i) => (
            <div key={p} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2">
              <span className="flex-1 text-sm font-semibold">{name(p)}</span>
              {mode !== 'equal' && (
                <Input
                  value={values[p] ?? ''}
                  onChange={(e) => setValues({ ...values, [p]: e.target.value })}
                  inputMode="decimal"
                  className="h-9 w-28 text-right"
                  trailing={mode === 'percent' ? '%' : '€'}
                  aria-label={`Parte de ${name(p)}`}
                />
              )}
              <span className="w-24 text-right text-sm font-bold tabular">{formatMoney(splits[i]?.amount ?? 0)}</span>
            </div>
          ))}
          {mode !== 'equal' && (
            <p className={`text-right text-xs font-semibold ${(mode === 'percent' ? Math.abs(pctSum - 100) < 0.01 : sum === total) ? 'text-success' : 'text-warning'}`}>
              {mode === 'percent' ? `Suma: ${pctSum} %` : `Suma: ${formatMoney(sum)} de ${formatMoney(total)}`}
            </p>
          )}
        </div>
      </div>
      {error && <p className="mt-3 rounded-xl bg-[color-mix(in_oklab,var(--danger)_12%,transparent)] px-3 py-2 text-sm font-semibold text-danger">{error}</p>}
    </Modal>
  );
}
