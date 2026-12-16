import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { BadgeEuro, Calculator, CircleCheck, Landmark, Pencil, Percent, PiggyBank, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Segmented } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/Progress';
import { prompt } from '@/components/ui/Prompt';
import { toast } from '@/components/ui/Toast';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, setField } from '@/components/shared/actions';
import { LinkedDocuments } from '@/components/shared/LinkedRecords';
import { loanDef } from './def';
import { AmortizationTable, LoanSimulator } from './LoanSimulator';
import { LOAN_KINDS, amortization, isLiability, loanStatus, nextInstallment, registerLoanPayment } from '@/services/finance2/loans';
import { optionLabel } from '@/constants/options';
import { formatDate, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { addMonths, format, parseISO } from 'date-fns';

export default function LoanDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [tab, setTab] = useState<'schedule' | 'payments' | 'sim'>('payments');
  const loan = useLiveQuery(async () => (await db.loans.get(id)) ?? null, [id]);
  const payments = useLiveQuery(() => db.loanPayments.where('loanId').equals(id).sortBy('date'), [id]) ?? [];
  if (loan === undefined) return <Page><div className="h-60" /></Page>;
  if (!loan) return <Page><EmptyState icon={Landmark} title="Préstamo no encontrado" action={<Button onClick={() => nav('/economia/prestamos')}>Volver</Button>} /></Page>;
  const st = loanStatus(loan, payments);
  const next = nextInstallment(loan, payments);
  const liability = isLiability(loan);
  const remaining = st.outstanding ? amortization({ principal: st.outstanding, rate: st.currentRate, months: Math.max(1, st.remainingMonths), startDate: format(addMonths(parseISO(st.nextDate ?? todayISO()), -1), 'yyyy-MM-dd'), rateChanges: loan.rateChanges }) : [];

  const payInstallment = async () => {
    const v = await prompt({
      title: 'Registrar cuota',
      description: 'Capital e intereses se separan: el capital reduce la deuda y solo los intereses y comisiones cuentan como gasto.',
      fields: [
        { name: 'date', label: 'Fecha', type: 'date', required: true },
        { name: 'principal', label: 'Capital', type: 'money' },
        { name: 'interest', label: 'Intereses', type: 'money' },
        { name: 'fees', label: 'Comisiones', type: 'money' },
        { name: 'accountId', label: 'Cuenta', type: 'account', required: true },
      ],
      initial: { date: next.date <= todayISO() ? next.date : todayISO(), principal: next.principal, interest: next.interest, accountId: loan.accountId },
      submitLabel: 'Registrar',
    });
    if (!v) return;
    await registerLoanPayment(loan, { kind: 'installment', date: v.date as string, principal: (v.principal as number) ?? 0, interest: (v.interest as number) ?? 0, fees: v.fees as number | undefined, accountId: v.accountId as string });
    toast.success('Cuota registrada');
  };
  const payExtra = async (kind: 'extra' | 'partial') => {
    const v = await prompt({
      title: kind === 'extra' ? 'Amortización anticipada' : 'Pago parcial',
      fields: [
        { name: 'date', label: 'Fecha', type: 'date', required: true },
        { name: 'principal', label: 'Capital amortizado', type: 'money', required: true },
        { name: 'fees', label: 'Comisión', type: 'money' },
        ...(kind === 'extra' ? [{ name: 'strategy', label: 'Efecto', type: 'select' as const, options: [{ value: 'term', label: 'Reducir plazo (misma cuota)' }, { value: 'payment', label: 'Reducir cuota (mismo plazo)' }] }] : []),
        { name: 'accountId', label: 'Cuenta', type: 'account', required: true },
      ],
      initial: { date: todayISO(), strategy: 'term', accountId: loan.accountId },
    });
    if (!v) return;
    await registerLoanPayment(loan, { kind, date: v.date as string, principal: Math.min(st.outstanding, v.principal as number), interest: 0, fees: v.fees as number | undefined, strategy: v.strategy as 'term' | 'payment' | undefined, accountId: v.accountId as string });
    toast.success('Pago registrado');
  };
  const rateChange = async () => {
    const v = await prompt({ title: 'Cambio de tipo de interés', fields: [{ name: 'date', label: 'Desde', type: 'date', required: true }, { name: 'rate', label: 'Nuevo TIN (%)', type: 'number', required: true }], initial: { date: todayISO(), rate: st.currentRate } });
    if (!v) return;
    await setField('loans', loan.id, { rateChanges: [...(loan.rateChanges ?? []), { date: v.date as string, rate: v.rate as number }] });
    toast.success('Tipo actualizado; la cuota se recalcula');
  };

  return (
    <Page>
      <DetailHero
        back="/economia/prestamos"
        color="#7D8A99"
        icon={<Landmark size={22} />}
        title={loan.name}
        subtitle={[optionLabel(LOAN_KINDS, loan.kind), loan.lender].filter(Boolean).join(' · ')}
        badges={<>{loan.status === 'paid' && <Badge variant="solid" color="#36A269">Liquidado</Badge>}<Badge variant="solid" color="#2C3A33">{st.currentRate} % {loan.rateType === 'variable' ? 'variable' : 'fijo'}</Badge></>}
        actions={<><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(loanDef, loan)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('loans', [loan.id], { onDone: () => nav('/economia/prestamos') })} /></>}
      />
      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Capital pendiente" value={formatMoney(st.outstanding)} hint={`de ${formatMoney(loan.principal)}`} />
        <Stat label="Próxima cuota" value={st.outstanding ? formatMoney(next.total) : '—'} hint={st.nextDate ? formatDate(st.nextDate) : 'Sin cuotas'} />
        <Stat label="Intereses pagados" value={formatMoney(st.paidInterest)} hint={`comisiones ${formatMoney(st.paidFees)}`} />
        <Stat label="Cuotas" value={`${st.installments}/${loan.months}`} hint={`${st.remainingMonths} restantes`} />
      </section>
      <div className="card mb-4 p-4">
        <ProgressBar value={st.progress} color="#7D8A99" />
        <p className="mt-2 text-xs text-muted">{st.progress} % del capital {liability ? 'amortizado' : 'devuelto'}</p>
        {loan.status === 'active' && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" icon={BadgeEuro} onClick={payInstallment}>Registrar cuota</Button>
            <Button size="sm" variant="secondary" icon={PiggyBank} onClick={() => payExtra('extra')}>Amortizar</Button>
            <Button size="sm" variant="secondary" onClick={() => payExtra('partial')}>Pago parcial</Button>
            {loan.rateType === 'variable' && <Button size="sm" variant="secondary" icon={Percent} onClick={rateChange}>Cambio de tipo</Button>}
            <Button size="sm" variant="ghost" icon={CircleCheck} onClick={() => setField('loans', loan.id, { status: 'paid' })}>Marcar liquidado</Button>
          </div>
        )}
      </div>
      <Segmented className="mb-3" value={tab} onChange={setTab} options={[{ value: 'payments', label: 'Pagos' }, { value: 'schedule', label: 'Cuotas previstas' }, { value: 'sim', label: <span className="flex items-center gap-1"><Calculator size={14} /> Simular</span> }]} />
      {tab === 'payments' ? (
        !payments.length ? (
          <p className="card p-6 text-center text-sm text-muted">Aún no hay pagos registrados.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {[...payments].reverse().map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  <b>{p.kind === 'installment' ? 'Cuota' : p.kind === 'extra' ? 'Amortización anticipada' : 'Pago parcial'}</b>
                  <span className="block text-xs text-muted">{formatDate(p.date)} · capital {formatMoney(p.principal)} · intereses {formatMoney(p.interest)}{p.fees ? ` · comisiones ${formatMoney(p.fees)}` : ''}</span>
                </span>
                <span className="flex items-center gap-2 font-bold tabular">
                  {formatMoney(p.principal + p.interest + (p.fees ?? 0))}
                  <IconButton icon={Trash2} label="Eliminar pago" size="sm" onClick={() => deleteWithUndo('loanPayments', [p.id], { label: 'este pago' })} />
                </span>
              </li>
            ))}
          </ul>
        )
      ) : tab === 'schedule' ? (
        <>
          <p className="mb-2 text-xs text-muted">Estimación de las cuotas restantes con el capital pendiente y el tipo vigente.</p>
          {remaining.length ? <AmortizationTable rows={remaining} /> : <p className="card p-6 text-center text-sm text-muted">No quedan cuotas.</p>}
        </>
      ) : (
        <LoanSimulator initial={{ principal: st.outstanding || loan.principal, rate: st.currentRate, months: Math.max(1, st.remainingMonths || loan.months) }} />
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h3 className="mb-2 font-bold">Condiciones</h3>
          <InfoGrid items={[
            { label: 'Importe inicial', value: formatMoney(loan.principal) },
            { label: 'Inicio', value: formatDate(loan.startDate) },
            { label: 'Fin', value: loan.endDate ? formatDate(loan.endDate) : '—' },
            { label: 'Comisiones iniciales', value: formatMoney(loan.fees ?? 0), hidden: !loan.fees },
            { label: 'Cambios de tipo', value: (loan.rateChanges ?? []).map((c) => `${formatDate(c.date)}: ${c.rate} %`).join(', '), hidden: !loan.rateChanges?.length },
          ]} />
        </section>
        <LinkedDocuments type="loan" id={loan.id} />
      </div>
    </Page>
  );
}
