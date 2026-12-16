import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { amortization, scheduleTotals, type Extra } from '@/services/finance2/loans';
import { centsToInput, formatMoney, toCents } from '@/utils/money';
import { todayISO, formatDate } from '@/utils/dates';
import { uuid } from '@/utils/id';

/** Simulador local: no guarda nada y se distingue de las condiciones reales de los préstamos. */
export function LoanSimulator({ initial }: { initial?: { principal: number; rate: number; months: number } }) {
  const [principal, setPrincipal] = useState(centsToInput(initial?.principal ?? 1_000_000));
  const [rate, setRate] = useState(String(initial?.rate ?? 5));
  const [months, setMonths] = useState(String(initial?.months ?? 60));
  const [extras, setExtras] = useState<(Extra & { id: string })[]>([]);
  const [showAll, setShowAll] = useState(false);
  const base = { principal: toCents(principal), rate: Number(rate.replace(',', '.')) || 0, months: Math.max(1, Number(months) || 1), startDate: todayISO() };
  const plain = useMemo(() => amortization(base), [base.principal, base.rate, base.months]); // eslint-disable-line react-hooks/exhaustive-deps
  const withExtras = useMemo(() => amortization({ ...base, extras }), [base.principal, base.rate, base.months, extras]); // eslint-disable-line react-hooks/exhaustive-deps
  const t0 = scheduleTotals(plain);
  const t1 = scheduleTotals(withExtras);
  const rows = extras.length ? withExtras : plain;

  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-surface-2/70 px-3 py-2 text-xs text-muted">Simulación orientativa con el sistema francés. No modifica tus préstamos registrados.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Importe"><Input inputMode="decimal" value={principal} onChange={(e) => setPrincipal(e.target.value)} trailing="€" /></Field>
        <Field label="TIN anual"><Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} trailing="%" /></Field>
        <Field label="Plazo (meses)"><Input inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Cuota estimada" value={formatMoney(plain[0]?.payment ?? 0)} />
        <Stat label="Intereses totales" value={formatMoney(t0.interest)} />
        <Stat label="Coste total" value={formatMoney(t0.paid)} />
        <Stat label="Con amortizaciones" value={extras.length ? formatMoney(t1.paid) : '—'} hint={extras.length ? `Ahorras ${formatMoney(t0.interest - t1.interest)} · ${t0.months - t1.months} meses menos` : 'Añade una abajo'} />
      </div>
      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-bold">Amortizaciones anticipadas</h3>
          <Button size="sm" variant="soft" icon={Plus} onClick={() => setExtras([...extras, { id: uuid(), after: 12, amount: 100_000, strategy: 'term' }])}>Añadir</Button>
        </div>
        {!extras.length && <p className="text-sm text-muted">Simula pagos extra y compara reducir plazo o reducir cuota.</p>}
        <div className="space-y-2">
          {extras.map((e, i) => (
            <div key={e.id} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
              <Field label="Tras la cuota"><Input inputMode="numeric" value={e.after} onChange={(ev) => setExtras(extras.map((x, j) => (j === i ? { ...x, after: Number(ev.target.value) || 1 } : x)))} /></Field>
              <Field label="Importe"><Input inputMode="decimal" value={centsToInput(e.amount)} onChange={(ev) => setExtras(extras.map((x, j) => (j === i ? { ...x, amount: toCents(ev.target.value) } : x)))} /></Field>
              <Field label="Efecto"><Select value={e.strategy} onChange={(ev) => setExtras(extras.map((x, j) => (j === i ? { ...x, strategy: ev.target.value as Extra['strategy'] } : x)))} options={[{ value: 'term', label: 'Reducir plazo' }, { value: 'payment', label: 'Reducir cuota' }]} /></Field>
              <IconButton icon={Trash2} label="Quitar" onClick={() => setExtras(extras.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>
      </section>
      <AmortizationTable rows={showAll ? rows : rows.slice(0, 24)} />
      {rows.length > 24 && <Button variant="ghost" className="w-full" onClick={() => setShowAll(!showAll)}>{showAll ? 'Ver menos' : `Ver las ${rows.length} cuotas`}</Button>}
    </div>
  );
}

export function AmortizationTable({ rows }: { rows: ReturnType<typeof amortization> }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm tabular">
        <thead className="bg-surface-2 text-left text-xs text-muted">
          <tr><th className="px-3 py-2">Nº</th><th className="px-3 py-2">Fecha</th><th className="px-3 py-2 text-right">Cuota</th><th className="px-3 py-2 text-right">Intereses</th><th className="px-3 py-2 text-right">Capital</th><th className="px-3 py-2 text-right">Pendiente</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.n}>
              <td className="px-3 py-1.5">{r.n}</td>
              <td className="px-3 py-1.5">{formatDate(r.date)}</td>
              <td className="px-3 py-1.5 text-right">{formatMoney(r.payment)}</td>
              <td className="px-3 py-1.5 text-right">{formatMoney(r.interest)}</td>
              <td className="px-3 py-1.5 text-right">{formatMoney(r.principal)}{r.extra ? <span className="block text-[11px] text-accent-ink">+{formatMoney(r.extra)} extra</span> : null}</td>
              <td className="px-3 py-1.5 text-right">{formatMoney(r.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
