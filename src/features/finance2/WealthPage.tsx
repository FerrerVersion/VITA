import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Scale } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Stat } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Field';
import { ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { EmptyState } from '@/components/ui/EmptyState';
import { EntityList, IconTile, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { wealthDef } from './def';
import { snapshotWealth, type WealthLine } from '@/services/finance2/wealth';
import { usePrefs } from '@/hooks/usePrefs';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { WealthItem } from '@/types/v2';

const SOURCE_LABEL: Record<WealthLine['source'], string> = { account: 'Cuenta', vehicle: 'Vehículo', home: 'Vivienda', loan: 'Préstamo', debt: 'Gastos compartidos', manual: 'Manual' };

export default function WealthPage() {
  const meta = MODULE_BY_KEY.wealth;
  const currency = usePrefs((s) => s.currency);
  const [w, setW] = useState<Awaited<ReturnType<typeof snapshotWealth>> | null>(null);
  const items = useLiveQuery(() => db.wealthItems.toArray(), []);
  const snaps = useLiveQuery(() => db.wealthSnapshots.orderBy('date').toArray(), []) ?? [];
  // Recalcula y guarda la foto del día cada vez que cambian los datos que intervienen.
  const stamp = useLiveQuery(async () => [await db.transactions.count(), await db.wealthItems.count(), await db.loanPayments.count(), (await db.vehicles.toArray()).map((v) => v.currentValue).join(), (await db.homes.toArray()).map((h) => h.value).join(), (await db.wealthItems.toArray()).map((i) => i.updatedAt).join()].join('|'), []);
  useEffect(() => {
    if (stamp === undefined) return;
    snapshotWealth(currency).then(setW);
  }, [stamp, currency]);

  const assets = w?.lines.filter((l) => l.side === 'asset') ?? [];
  const liabilities = w?.lines.filter((l) => l.side === 'liability') ?? [];
  const group = (ls: WealthLine[]) => Object.entries(ls.reduce<Record<string, number>>((m, l) => ((m[l.group] = (m[l.group] ?? 0) + l.value), m), {})).map(([name, value]) => ({ name, value }));
  const history = snaps.map((s) => ({ label: formatDate(s.date), activos: s.assets, pasivos: s.liabilities, neto: s.assets - s.liabilities }));

  return (
    <Page wide>
      <PageHeader title="Patrimonio" subtitle="Lo que tienes menos lo que debes, con valoraciones manuales" icon={meta.icon} color={meta.color} back="/economia" actions={<Button variant="primary" icon={Plus} onClick={() => openForm(wealthDef)}>Valoración</Button>} />
      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Activos" value={formatMoney(w?.assets ?? 0)} color="#36A269" />
        <Stat label="Pasivos" value={formatMoney(w?.liabilities ?? 0)} color="#D65C5C" />
        <Stat label="Patrimonio neto" value={formatMoney(w?.net ?? 0)} color={meta.color} />
      </section>
      <p className="mb-4 rounded-xl bg-surface-2/70 px-3 py-2 text-xs text-muted">
        Las cuentas, los vehículos (valor actual), las viviendas propias (valor) y los préstamos se toman de sus módulos. Para no contarlos dos veces, no los añadas también como valoración manual.
      </p>
      <section className="mb-4 grid gap-4 lg:grid-cols-3">
        <ChartCard title="Evolución del patrimonio neto" empty={history.length < 2}>
          <TrendChart data={history} lines={[{ key: 'neto', name: 'Neto', color: meta.color }, { key: 'activos', name: 'Activos', color: '#36A269' }, { key: 'pasivos', name: 'Pasivos', color: '#D65C5C' }]} money />
        </ChartCard>
        <ChartCard title="Activos" empty={!assets.length}><DonutChart data={group(assets)} money /></ChartCard>
        <ChartCard title="Pasivos" empty={!liabilities.length}><DonutChart data={group(liabilities)} money /></ChartCard>
      </section>
      {!w?.lines.length ? (
        <EmptyState icon={Scale} title="Aún no hay patrimonio registrado" description="Añade cuentas, el valor actual de tus vehículos o viviendas, o valoraciones manuales de inversiones y bienes." color={meta.color} />
      ) : (
        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          {[{ title: 'Activos', ls: assets }, { title: 'Pasivos', ls: liabilities }].map((g) => (
            <section key={g.title} className="card p-4">
              <h3 className="mb-2 font-bold">{g.title}</h3>
              {!g.ls.length ? <p className="text-sm text-muted">Nada registrado.</p> : (
                <ul className="divide-y divide-line">
                  {g.ls.map((l) => (
                    <li key={l.key}>
                      <Link to={l.link ?? '#'} className="flex items-center justify-between gap-3 py-2 text-sm hover:opacity-80">
                        <span className="min-w-0"><span className="block truncate font-semibold">{l.name}</span><span className="text-xs text-muted">{l.group} · {SOURCE_LABEL[l.source]}</span></span>
                        <span className="font-bold tabular">{formatMoney(l.value)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
      <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">Valoraciones manuales</h2>
      <EntityList<WealthItem>
        def={wealthDef}
        items={items}
        search={(i) => [i.name, i.notes]}
        filters={[{ key: 'side', label: 'Tipo', options: [{ value: 'asset', label: 'Activos' }, { value: 'liability', label: 'Pasivos' }], get: (i) => i.side }]}
        renderRow={(i) => (
          <RowContent leading={<IconTile icon={Scale} color={i.side === 'asset' ? '#36A269' : '#D65C5C'} size={40} />} title={i.name} subtitle={`Valorado el ${formatDate(i.date)}`} meta={<Badge>{i.side === 'asset' ? 'Activo' : 'Pasivo'}</Badge>} trailing={<b className="tabular">{formatMoney(i.value)}</b>} />
        )}
        empty={{ icon: Scale, title: 'Sin valoraciones manuales', description: 'Inversiones, bienes personales, efectivo fuera de cuentas, hipotecas no registradas como préstamo…', color: meta.color }}
      />
    </Page>
  );
}
