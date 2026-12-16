import { usePrefs } from '@/hooks/usePrefs';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { Modal } from './Modal';
import { Button } from './Button';
import { Field, Input, Select, Textarea } from './Field';
import { AccountSelect } from '@/components/shared/AccountPicker';
import { centsToInput, toCents } from '@/utils/money';

export interface PromptField {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'money' | 'number' | 'date' | 'time' | 'select' | 'account';
  options?: { value: string; label: string }[];
  /** Texto tras el importe (moneda). */
  suffix?: string;
  required?: boolean;
  hint?: string;
  step?: number;
  allowExternal?: boolean;
}

interface PromptOptions {
  title: string;
  description?: string;
  fields: PromptField[];
  initial?: Record<string, unknown>;
  submitLabel?: string;
}

type Values = Record<string, unknown>;

interface PromptStore {
  current: (PromptOptions & { resolve: (v: Values | null) => void }) | null;
  ask: (o: PromptOptions) => Promise<Values | null>;
  close: (v: Values | null) => void;
}

const usePromptStore = create<PromptStore>((set, get) => ({
  current: null,
  ask: (o) => new Promise((resolve) => set({ current: { ...o, resolve } })),
  close: (v) => {
    get().current?.resolve(v);
    set({ current: null });
  },
}));

/** Pequeño formulario modal. Los campos 'money' se devuelven en céntimos y 'number' como número. */
export const prompt = (o: PromptOptions) => usePromptStore.getState().ask(o);

export function PromptHost() {
  const { current, close } = usePromptStore();
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  useEffect(() => {
    if (!current) return;
    const v: Record<string, string> = {};
    for (const f of current.fields) {
      const raw = current.initial?.[f.name];
      v[f.name] = raw === undefined || raw === null ? '' : f.type === 'money' ? centsToInput(raw as number) : String(raw);
    }
    setValues(v);
    setError('');
  }, [current]);
  if (!current) return null;
  const submit = () => {
    const out: Values = {};
    for (const f of current.fields) {
      const raw = values[f.name] ?? '';
      if (f.required && !raw.trim()) return setError(`Completa «${f.label}»`);
      if (f.type === 'money') {
        const c = raw ? toCents(raw) : undefined;
        if (f.required && !(c && c > 0)) return setError(`«${f.label}» debe ser mayor que 0`);
        out[f.name] = c;
      } else if (f.type === 'number') out[f.name] = raw === '' ? undefined : Number(raw.replace(',', '.'));
      else out[f.name] = raw || undefined;
    }
    close(out);
  };
  return (
    <Modal
      open
      onClose={() => close(null)}
      title={current.title}
      description={current.description}
      footer={<><Button variant="ghost" onClick={() => close(null)}>Cancelar</Button><Button variant="primary" onClick={submit}>{current.submitLabel ?? 'Guardar'}</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), submit())}>
        {current.fields.map((f) => (
          <Field key={f.name} label={f.label} hint={f.hint} optional={!f.required}>
            {f.type === 'textarea' ? (
              <Textarea rows={3} value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
            ) : f.type === 'select' ? (
              <Select value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} options={f.options} />
            ) : f.type === 'account' ? (
              <AccountSelect value={values[f.name] || undefined} onChange={(v) => setValues({ ...values, [f.name]: v ?? '' })} allowExternal={f.allowExternal} />
            ) : (
              <Input
                type={f.type === 'money' || f.type === 'number' ? 'text' : f.type}
                inputMode={f.type === 'money' || f.type === 'number' ? 'decimal' : undefined}
                value={values[f.name] ?? ''}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                trailing={f.type === 'money' ? (f.suffix ?? currencySymbol()) : undefined}
              />
            )}
          </Field>
        ))}
        {error && <p className="text-sm font-semibold text-danger">{error}</p>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function currencySymbol() {
  const cur = usePrefs.getState().currency;
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: cur }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? cur;
}
