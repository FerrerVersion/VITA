import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { TrendingUp } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Stat } from '@/components/ui/Card';
import { Badge, Segmented, Switch } from '@/components/ui/Field';
import { ChartCard, TrendChart } from '@/components/ui/Charts';
import { EmptyState } from '@/components/ui/EmptyState';
import { forecastBalance, FORECAST_SOURCE_LABEL, HORIZONS } from '@/services/finance2/forecast';
import { setV2, useV2 } from '@/services/system/settings2';
import { usePrefs } from '@/hooks/usePrefs';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

export default function ForecastPage() {
  const meta = MODULE_BY_KEY.forecast;
  const currency = usePrefs((s) => s.currency);
  const v2 = useV2();
  const [h, setH] = useState('30');
  const [data, setData] = useState<Awaited<ReturnType<typeof forecastBalance>> | null>(null);
  const stamp = useLiveQuery(async () => [await db.transactions.count(), await db.subscriptions.toArray().then((x) => x.map((s) => s.updatedAt).join()), await db.loanPayments.count(), await db.loans.count(), await db.homeBills.count()].join('|'), []);
  useEffect(() => {
    if (stamp === undefined) return;
    const days = HORIZONS.find((x) => x.value === h)!.days;
    forecastBalance(currency, days, { includeBudgets: v2.forecastIncludeBudgets }).then(setData);
  }, [stamp, h, currency, v2.forecastIncludeBudgets]);

  return (
    <Page wide>
      <PageHeader title="Previsiones" subtitle="Estimación a partir de recurrentes, suscripciones, cuotas y facturas" icon={meta.icon} color={meta.color} back="/economia" />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented value={h} onChange={setH} options={HORIZONS.map((x) => ({ value: x.value, label: x.label }))} />
        <Switch checked={v2.forecastIncludeBudgets} onChange={(v) => setV2({ forecastIncludeBudgets: v })} label="Incluir lo que queda de cada presupuesto" />
      </div>
      <p className="mb-4 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-muted">Todo lo de esta página es <b>estimado</b>: nunca se registra como movimiento. Los movimientos reales se añaden en Economía o al registrar un cobro o una cuota.</p>
      {data && (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Saldo actual (real)" value={formatMoney(data.start)} />
            <Stat label="Entradas previstas" value={formatMoney(data.income)} color="#36A269" />
            <Stat label="Salidas previstas" value={formatMoney(data.expenses)} color="#D65C5C" />
            <Stat label="Saldo estimado" value={formatMoney(data.end)} hint={`el ${formatDate(data.to)}`} color={meta.color} />
          </section>
          <ChartCard title="Saldo estimado">
            <TrendChart data={data.series} lines={[{ key: 'saldo', name: 'Saldo estimado', color: meta.color }]} money area />
          </ChartCard>
          <section className="mt-4">
            {!data.events.length ? (
              <EmptyState compact icon={TrendingUp} title="Nada previsto" description="Crea movimientos recurrentes, suscripciones o préstamos para ver aquí lo que viene." color={meta.color} />
            ) : (
              <ul className="card divide-y divide-line">
                {data.events.map((e) => (
                  <li key={e.key}>
                    <Link to={e.link ?? '#'} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2/50">
                      <span className="w-16 shrink-0 text-xs text-muted tabular">{formatDate(e.date)}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
                      <Badge className="hidden sm:inline-flex">{FORECAST_SOURCE_LABEL[e.source]}</Badge>
                      <span className={cn('font-bold tabular', e.amount > 0 ? 'text-success' : 'text-ink')}>{formatMoney(e.amount, undefined, { sign: true })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Page>
  );
}
