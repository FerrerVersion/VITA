import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Calculator, Landmark, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge, Segmented } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/Progress';
import { EntityList, IconTile, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { loanDef } from './def';
import { LoanSimulator } from './LoanSimulator';
import { LOAN_KINDS, isLiability, loanStatus } from '@/services/finance2/loans';
import { MODULE_BY_KEY } from '@/constants/modules';
import { optionLabel } from '@/constants/options';
import { formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { Loan } from '@/types/v2';

export default function LoansPage() {
  const meta = MODULE_BY_KEY.loans;
  const nav = useNavigate();
  const [tab, setTab] = useState<'loans' | 'sim'>('loans');
  const loans = useLiveQuery(() => db.loans.toArray(), []);
  const payments = useLiveQuery(() => db.loanPayments.toArray(), []) ?? [];
  const st = (l: Loan) => loanStatus(l, payments.filter((p) => p.loanId === l.id));
  const owed = (loans ?? []).filter((l) => isLiability(l) && l.status === 'active').reduce((a, l) => a + st(l).outstanding, 0);
  const lent = (loans ?? []).filter((l) => !isLiability(l) && l.status === 'active').reduce((a, l) => a + st(l).outstanding, 0);
  const monthly = (loans ?? []).filter((l) => isLiability(l) && l.status === 'active').reduce((a, l) => a + st(l).payment, 0);
  const interest = (loans ?? []).reduce((a, l) => a + (isLiability(l) ? st(l).paidInterest : 0), 0);

  return (
    <Page wide>
      <PageHeader title="Préstamos y financiación" subtitle="Capital pendiente, cuotas e intereses" icon={meta.icon} color={meta.color} back="/economia" actions={<Button variant="primary" icon={Plus} onClick={() => openForm(loanDef)}>Nuevo</Button>} />
      <Segmented className="mb-4" value={tab} onChange={setTab} options={[{ value: 'loans', label: 'Mis préstamos' }, { value: 'sim', label: <span className="flex items-center gap-1.5"><Calculator size={15} /> Simulador</span> }]} />
      {tab === 'sim' ? (
        <LoanSimulator />
      ) : (
        <>
          {!!loans?.length && (
            <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Capital pendiente" value={formatMoney(owed)} hint="lo que debes" color="#D65C5C" />
              <Stat label="Cuotas mensuales" value={formatMoney(monthly)} hint="estimadas" />
              <Stat label="Intereses pagados" value={formatMoney(interest)} />
              <Stat label="Te deben" value={formatMoney(lent)} hint="dinero prestado" color="#36A269" />
            </section>
          )}
          <EntityList<Loan>
            def={loanDef}
            items={loans}
            viewKey="loans"
            onOpen={(l) => nav(`/economia/prestamos/${l.id}`)}
            search={(l) => [l.name, l.lender, l.notes]}
            filters={[
              { key: 'status', label: 'Estado', options: [{ value: 'active', label: 'Activos' }, { value: 'paid', label: 'Liquidados' }], get: (l) => l.status },
              { key: 'kind', label: 'Tipo', options: LOAN_KINDS, get: (l) => l.kind },
            ]}
            renderRow={(l) => {
              const s = st(l);
              return (
                <RowContent
                  leading={<IconTile icon={Landmark} color={isLiability(l) ? meta.color : '#36A269'} size={44} />}
                  title={l.name}
                  subtitle={`${optionLabel(LOAN_KINDS, l.kind)}${l.lender ? ` · ${l.lender}` : ''}${s.nextDate ? ` · próxima cuota ${formatDate(s.nextDate)}` : ''}`}
                  meta={<div className="w-full max-w-[220px]"><ProgressBar value={s.progress} color={meta.color} height={6} /></div>}
                  trailing={<span className="text-right"><span className="block font-bold tabular">{formatMoney(s.outstanding)}</span><span className="block text-[11px] text-muted">{l.status === 'paid' ? <Badge color="#36A269">Liquidado</Badge> : `${formatMoney(s.payment)}/mes`}</span></span>}
                />
              );
            }}
            empty={{ icon: Landmark, title: 'Sin préstamos', description: 'Registra préstamos, hipotecas, compras a plazos o dinero prestado para seguir el capital pendiente y los intereses.', color: meta.color }}
          />
        </>
      )}
    </Page>
  );
}
