import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, format, parseISO } from 'date-fns';
import { Archive, ArchiveRestore, BadgeEuro, CirclePause, CirclePlay, CircleX, History, Plus, Receipt, TrendingUp } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { prompt } from '@/components/ui/Prompt';
import { toast } from '@/components/ui/Toast';
import { BarsChart, ChartCard, DonutChart } from '@/components/ui/Charts';
import { EntityList, IconTile, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { setField } from '@/components/shared/actions';
import { usePeople } from '@/services/people';
import { subscriptionDef } from './def';
import {
  BILLING_PERIODS, SUBSCRIPTION_STATUS, changeSubscriptionPrice, changeSubscriptionStatus, isCharging, monthlyEquivalent, registerSubscriptionPayment, savedSinceCancel, yearlyEquivalent,
} from '@/services/finance2/subscriptions';
import { MODULE_BY_KEY } from '@/constants/modules';
import { optionColor, optionLabel } from '@/constants/options';
import { countdownLabel, daysUntil, formatDate, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { Subscription } from '@/types/v2';

export default function SubscriptionsPage() {
  const meta = MODULE_BY_KEY.subscriptions;
  const people = usePeople();
  const [historyOf, setHistoryOf] = useState<Subscription | null>(null);
  const subs = useLiveQuery(() => db.subscriptions.toArray(), []);
  const subTxs = useLiveQuery(() => db.transactions.where('subscriptionId').above('').toArray(), []) ?? [];
  const events = useLiveQuery(() => (historyOf ? db.subscriptionEvents.where('subscriptionId').equals(historyOf.id).reverse().sortBy('date') : []), [historyOf]);

  const active = (subs ?? []).filter(isCharging);
  const monthly = active.reduce((a, s) => a + monthlyEquivalent(s), 0);
  const next = [...active].filter((s) => s.nextCharge).sort((a, b) => a.nextCharge!.localeCompare(b.nextCharge!))[0];
  const byCat = Object.entries(active.reduce<Record<string, number>>((m, s) => ((m[s.category] = (m[s.category] ?? 0) + monthlyEquivalent(s)), m), {})).map(([name, value]) => ({ name, value }));
  const byHolder = Object.entries(active.reduce<Record<string, number>>((m, s) => {
    const k = people.name(s.holderId ?? 'me');
    m[k] = (m[k] ?? 0) + monthlyEquivalent(s);
    return m;
  }, {})).map(([name, value]) => ({ name, value }));
  const saved = (subs ?? []).reduce((a, s) => a + savedSinceCancel(s), 0);
  const months = Array.from({ length: 12 }, (_, i) => format(addMonths(new Date(), i - 11), 'yyyy-MM'));
  const evolution = months.map((m) => ({ label: format(parseISO(`${m}-01`), 'MMM'), gasto: subTxs.filter((t) => t.date.startsWith(m)).reduce((a, t) => a + t.amount, 0) }));

  const pay = async (s: Subscription) => {
    const v = await prompt({
      title: `Registrar cobro de ${s.name}`,
      description: 'Se crea un gasto en la cuenta y se avanza el próximo cobro.',
      fields: [
        { name: 'date', label: 'Fecha', type: 'date', required: true },
        { name: 'amount', label: 'Importe', type: 'money', required: true },
        { name: 'accountId', label: 'Cuenta', type: 'account', required: true },
      ],
      initial: { date: s.nextCharge && s.nextCharge <= todayISO() ? s.nextCharge : todayISO(), amount: s.amount, accountId: s.accountId },
      submitLabel: 'Registrar',
    });
    if (!v) return;
    await registerSubscriptionPayment(s, { date: v.date as string, amount: v.amount as number, accountId: v.accountId as string });
    toast.success('Cobro registrado en Economía');
  };
  const price = async (s: Subscription) => {
    const v = await prompt({ title: 'Cambio de precio', fields: [{ name: 'amount', label: 'Nuevo importe', type: 'money', required: true }, { name: 'date', label: 'Desde', type: 'date', required: true }, { name: 'note', label: 'Nota', type: 'text' }], initial: { amount: s.amount, date: todayISO() } });
    if (!v) return;
    await changeSubscriptionPrice(s, v.amount as number, v.date as string, v.note as string | undefined);
    toast.success('Precio actualizado');
  };

  return (
    <Page wide>
      <PageHeader title="Suscripciones" subtitle="Servicios que pagas de forma periódica" icon={meta.icon} color={meta.color} back="/economia" actions={<Button variant="primary" icon={Plus} onClick={() => openForm(subscriptionDef)}>Nueva</Button>} />
      {!!subs?.length && (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Coste mensual" value={formatMoney(monthly)} hint="equivalente" icon={BadgeEuro} color={meta.color} />
            <Stat label="Coste anual" value={formatMoney(monthly * 12)} hint="equivalente" icon={TrendingUp} color="#5F95B5" />
            <Stat label="Activas" value={active.length} hint={`de ${subs.length}`} icon={Receipt} color="#36A269" />
            <Stat label="Próximo cobro" value={next ? formatMoney(next.amount) : '—'} hint={next ? `${next.name} · ${countdownLabel(daysUntil(next.nextCharge))}` : 'Nada previsto'} icon={History} color="#E5A94D" />
          </section>
          <section className="mb-4 grid gap-4 lg:grid-cols-3">
            <ChartCard title="Por categoría (mensual)" empty={!byCat.length}><DonutChart data={byCat} money /></ChartCard>
            <ChartCard title="Por titular (mensual)" empty={!byHolder.length}><DonutChart data={byHolder} money /></ChartCard>
            <ChartCard title="Cobros registrados" empty={!subTxs.length}><BarsChart data={evolution} bars={[{ key: 'gasto', name: 'Cobrado', color: meta.color }]} money height={200} /></ChartCard>
          </section>
          {saved > 0 && <p className="card mb-4 p-4 text-sm">Has dejado de pagar <b>{formatMoney(saved)}</b> desde que cancelaste suscripciones (estimación según su cuota mensual).</p>}
        </>
      )}
      <EntityList<Subscription>
        def={subscriptionDef}
        items={subs}
        viewKey="subscriptions"
        search={(s) => [s.name, s.category, s.description, s.notes]}
        filters={[
          { key: 'status', label: 'Estado', options: SUBSCRIPTION_STATUS, get: (s) => s.status },
          { key: 'archived', label: 'Archivo', options: [{ value: '0', label: 'Sin archivar' }, { value: '1', label: 'Archivadas' }], get: (s) => (s.archived ? '1' : '0') },
        ]}
        sorts={[
          { key: 'next', label: 'Próximo cobro', fn: (a, b) => (a.nextCharge ?? '9').localeCompare(b.nextCharge ?? '9') },
          { key: 'cost', label: 'Coste mensual', fn: (a, b) => monthlyEquivalent(b) - monthlyEquivalent(a) },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
        ]}
        extraActions={(s) => [
          ...(isCharging(s) ? [{ label: 'Registrar cobro', icon: BadgeEuro, onSelect: () => pay(s) }] : []),
          { label: 'Cambiar precio', icon: TrendingUp, onSelect: () => price(s) },
          { label: 'Historial', icon: History, onSelect: () => setHistoryOf(s) },
          ...(s.status === 'paused' || s.status === 'cancelled'
            ? [{ label: 'Reactivar', icon: CirclePlay, onSelect: () => changeSubscriptionStatus(s, 'active') }]
            : [{ label: 'Pausar', icon: CirclePause, onSelect: () => changeSubscriptionStatus(s, 'paused') }, { label: 'Cancelar suscripción', icon: CircleX, onSelect: () => changeSubscriptionStatus(s, 'cancelled') }]),
          s.archived ? { label: 'Desarchivar', icon: ArchiveRestore, onSelect: () => setField('subscriptions', s.id, { archived: 0 }) } : { label: 'Archivar', icon: Archive, onSelect: () => setField('subscriptions', s.id, { archived: 1 }) },
        ]}
        renderRow={(s) => (
          <RowContent
            leading={s.icon ? <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-xl">{s.icon}</span> : <IconTile icon={Receipt} color={meta.color} size={44} />}
            title={s.name}
            subtitle={`${s.category} · ${optionLabel(BILLING_PERIODS.map(({ value, label }) => ({ value, label })), s.period)}${s.nextCharge && isCharging(s) ? ` · ${formatDate(s.nextCharge)}` : ''}`}
            meta={<><Badge color={optionColor(SUBSCRIPTION_STATUS, s.status)}>{optionLabel(SUBSCRIPTION_STATUS, s.status)}</Badge>{s.archived ? <Badge>Archivada</Badge> : null}</>}
            trailing={<span className="text-right"><span className="block font-bold tabular">{formatMoney(s.amount)}</span><span className="block text-[11px] text-muted tabular">{formatMoney(yearlyEquivalent(s))}/año</span></span>}
          />
        )}
        empty={{ icon: Receipt, title: 'Sin suscripciones', description: 'Registra tus servicios periódicos para ver cuánto pagas al mes y al año, y cuándo es el próximo cobro.', color: meta.color }}
      />
      <Modal open={!!historyOf} onClose={() => setHistoryOf(null)} title={`Historial · ${historyOf?.name ?? ''}`}>
        {!events?.length ? (
          <p className="text-sm text-muted">Aún no hay cobros ni cambios registrados.</p>
        ) : (
          <ul className="divide-y divide-line">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  <b>{e.kind === 'payment' ? 'Cobro' : e.kind === 'price' ? 'Cambio de precio' : `Estado: ${optionLabel(SUBSCRIPTION_STATUS, e.status ?? '')}`}</b>
                  <span className="block text-xs text-muted">{formatDate(e.date)}{e.note ? ` · ${e.note}` : ''}</span>
                </span>
                <span className="tabular">{e.kind === 'price' ? `${formatMoney(e.previousAmount)} → ${formatMoney(e.amount)}` : e.amount ? formatMoney(e.amount) : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </Page>
  );
}
