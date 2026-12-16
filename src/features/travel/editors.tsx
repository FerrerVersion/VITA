import { Plus, X } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { CURRENCY_OPTIONS } from '@/features/finance2/currencies';
import { EXPENSE_CATEGORIES } from '@/constants/options';
import { toCents } from '@/utils/money';
import { usePrefs } from '@/hooks/usePrefs';

/** Monedas del viaje con tipo de cambio manual: 1 unidad extranjera = X en la moneda principal. */
export function CurrenciesEditor({ value = [], onChange }: { value?: { code: string; rate: number }[]; onChange: (v: { code: string; rate: number }[]) => void }) {
  const base = usePrefs((s) => s.currency);
  return (
    <div className="space-y-2">
      {value.map((c, i) => (
        <div key={i} className="flex items-center gap-2">
          <Select aria-label="Moneda" value={c.code} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, code: e.target.value } : x)))} options={CURRENCY_OPTIONS.filter((o) => o.value !== base)} className="w-32" />
          <span className="text-sm text-muted">1 = </span>
          <Input aria-label="Tipo de cambio" inputMode="decimal" defaultValue={c.rate} onBlur={(e) => onChange(value.map((x, j) => (j === i ? { ...x, rate: Number(e.target.value.replace(',', '.')) || 0 } : x)))} className="w-28" />
          <span className="text-sm text-muted">{base}</span>
          <IconButton icon={X} label="Quitar moneda" size="sm" onClick={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button type="button" size="sm" variant="soft" icon={Plus} onClick={() => onChange([...value, { code: CURRENCY_OPTIONS.find((o) => o.value !== base)!.value, rate: 1 }])}>Moneda</Button>
      <p className="text-xs text-muted">El cambio es manual: VITA no consulta servicios externos.</p>
    </div>
  );
}

export function CategoryBudgetsEditor({ value = {}, onChange }: { value?: Record<string, number>; onChange: (v: Record<string, number>) => void }) {
  const entries = Object.entries(value);
  return (
    <div className="space-y-2">
      {entries.map(([cat, cents]) => (
        <div key={cat} className="flex items-center gap-2">
          <span className="w-32 truncate text-sm">{cat}</span>
          <Input aria-label={`Presupuesto ${cat}`} inputMode="decimal" defaultValue={(cents / 100).toString().replace('.', ',')} onBlur={(e) => onChange({ ...value, [cat]: toCents(e.target.value) })} className="w-32" />
          <IconButton icon={X} label="Quitar" size="sm" onClick={() => { const n = { ...value }; delete n[cat]; onChange(n); }} />
        </div>
      ))}
      <Select aria-label="Añadir categoría" value="" onChange={(e) => e.target.value && onChange({ ...value, [e.target.value]: 0 })} placeholder="Añadir categoría…" options={['Alojamiento', 'Transporte', 'Comida', 'Actividades', 'Compras', ...EXPENSE_CATEGORIES].filter((c, i, a) => a.indexOf(c) === i && !(c in value)).map((c) => ({ value: c, label: c }))} />
    </div>
  );
}
