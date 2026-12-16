import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Cog, Sparkles, ShieldCheck, Car, Fuel, Gauge, Pencil, Trash2, Wrench, Euro, TrendingUp, CalendarClock } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Segmented } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { Stat } from '@/components/ui/Card';
import { BarsChart, ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { ChildSection } from '@/components/shared/ChildSection';
import { RowContent, IconTile } from '@/components/shared/EntityList';
import { LinkedDocuments } from '@/components/shared/LinkedRecords';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo } from '@/components/shared/actions';
import { breakdownDef, fuelDef, modificationDef, partDef, vehicleDef, vehicleRecordDef } from './def';
import { vehicleName } from './VehiclesPage';
import { kmPerDay, nextLimit, ownershipCost, vehicleStats } from './stats';
import { BREAKDOWN_STATUS, VEHICLE_RECORD_KINDS, optionColor, optionLabel } from '@/constants/options';
import { countdownLabel, daysUntil, formatDate, fmt, parseDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { VehicleRecord } from '@/types/entities';

type Tab = 'summary' | 'maintenance' | 'fuel' | 'breakdowns' | 'parts' | 'stats';
const SPECIAL = ['breakdown', 'part', 'modification'];
const km = (n?: number) => (n || n === 0 ? `${n.toLocaleString('es-ES')} km` : '—');

export default function VehicleDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('summary');
  const v = useLiveQuery(async () => (await db.vehicles.get(id)) ?? null, [id]);
  const records = useLiveQuery(() => db.vehicleRecords.where('vehicleId').equals(id).reverse().sortBy('date'), [id]);
  const all = useMemo(() => records ?? [], [records]);
  const stats = useMemo(() => vehicleStats(all), [all]);

  const monthly = useMemo(() => {
    const map = new Map<string, { label: string; fuel: number; maintenance: number }>();
    for (const r of [...all].sort((a, b) => a.date.localeCompare(b.date))) {
      const k = r.date.slice(0, 7);
      const e = map.get(k) ?? { label: fmt(parseDate(`${k}-01`)!, 'MMM yy'), fuel: 0, maintenance: 0 };
      if (r.kind === 'fuel') e.fuel += r.cost ?? 0;
      else e.maintenance += r.cost ?? 0;
      map.set(k, e);
    }
    return [...map.values()].slice(-12);
  }, [all]);
  const yearly = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of all) map.set(r.date.slice(0, 4), (map.get(r.date.slice(0, 4)) ?? 0) + (r.cost ?? 0));
    return [...map.entries()].sort().map(([label, total]) => ({ label, total }));
  }, [all]);
  const byKind = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of all) if (r.cost) map.set(r.kind === 'fuel' ? 'Combustible' : optionLabel(VEHICLE_RECORD_KINDS, r.kind), (map.get(r.kind === 'fuel' ? 'Combustible' : optionLabel(VEHICLE_RECORD_KINDS, r.kind)) ?? 0) + r.cost);
    return [...map.entries()].map(([name, value]) => ({ name, value }));
  }, [all]);
  const mileageSeries = useMemo(() => all.filter((r) => r.mileage).sort((a, b) => a.date.localeCompare(b.date)).map((r) => ({ label: fmt(r.date, 'd MMM yy'), km: r.mileage })), [all]);

  if (v === undefined) return <Page><div className="h-60" /></Page>;
  if (!v) return <Page><EmptyState icon={Car} title="Vehículo no encontrado" action={<Button onClick={() => nav('/vehiculos')}>Volver</Button>} /></Page>;

  const maintenance = all.filter((r) => r.kind !== 'fuel' && !SPECIAL.includes(r.kind));
  const breakdowns = all.filter((r) => r.kind === 'breakdown');
  const parts = all.filter((r) => r.kind === 'part');
  const mods = all.filter((r) => r.kind === 'modification');
  const perDay = kmPerDay(all);
  const own = ownershipCost(v, all);
  const fuel = all.filter((r) => r.kind === 'fuel');
  // Próximos mantenimientos: el último de cada tipo con fecha o km de próxima revisión
  const latestByKind = new Map<string, VehicleRecord>();
  for (const r of [...maintenance, ...parts]) { const k = r.kind === 'part' ? `part:${r.title}` : r.kind; if (!latestByKind.has(k)) latestByKind.set(k, r); }
  const upcoming = [...latestByKind.values()].filter((r) => r.nextDate || r.nextMileage).sort((a, b) => (nextLimit(a, v.mileage, perDay)?.date?.getTime() ?? Infinity) - (nextLimit(b, v.mileage, perDay)?.date?.getTime() ?? Infinity));
  const label = (r: VehicleRecord) => r.title || optionLabel(VEHICLE_RECORD_KINDS, r.kind);

  return (
    <Page>
      <DetailHero
        back="/vehiculos"
        photos={v.photoIds}
        color="#7D877F"
        title={vehicleName(v)}
        subtitle={[v.plate, v.year].filter(Boolean).join(' · ')}
        badges={<><Badge variant="solid" color="#2C3A33">{km(v.mileage)}</Badge>{v.fuel && <Badge variant="solid" color="#5F95B5">{v.fuel}</Badge>}</>}
        actions={<><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(vehicleDef, v)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('vehicles', [v.id], { onDone: () => nav('/vehiculos') })} /></>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="scrollbar-none -mx-4 max-w-[calc(100%+2rem)] overflow-x-auto px-4"><Segmented<Tab> value={tab} onChange={setTab} layoutId="vehicle-tabs" options={[{ value: 'summary', label: 'Resumen' }, { value: 'maintenance', label: 'Mantenimiento' }, { value: 'fuel', label: 'Repostajes' }, { value: 'breakdowns', label: `Averías${breakdowns.filter((b) => b.status !== 'fixed').length ? ` (${breakdowns.filter((b) => b.status !== 'fixed').length})` : ''}` }, { value: 'parts', label: 'Piezas y mods' }, { value: 'stats', label: 'Estadísticas' }]} /></div>
        <div className="flex gap-2">
          <Button size="sm" variant="primary" icon={Fuel} onClick={() => openForm(fuelDef, { vehicleId: v.id, mileage: v.mileage })}>Repostaje</Button>
          <Button size="sm" variant="secondary" icon={Wrench} onClick={() => openForm(vehicleRecordDef, { vehicleId: v.id, mileage: v.mileage })}>Mantenimiento</Button>
        </div>
      </div>

      {tab === 'summary' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Consumo medio" value={stats.avgConsumption !== null ? `${stats.avgConsumption.toLocaleString('es-ES')} L/100` : '—'} icon={Gauge} color="#5F95B5" hint={stats.avgConsumption === null ? 'Necesita 2 repostajes con depósito lleno' : undefined} />
              <Stat label="Coste por km" value={stats.costPerKm !== null ? `${stats.costPerKm.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €` : '—'} icon={Euro} />
              <Stat label="Gasto total" value={formatMoney(stats.totalCost)} icon={TrendingUp} color="#D65C5C" />
              <Stat label="Km registrados" value={stats.distance ? km(stats.distance) : '—'} />
            </div>
            <section className="card p-4">
              <h3 className="mb-3 flex items-center gap-2 font-bold"><CalendarClock size={17} className="text-muted" /> Próximos mantenimientos</h3>
              {upcoming.length === 0 ? <p className="text-sm text-muted">Indica la próxima revisión (fecha o km) al registrar un mantenimiento para recibir recordatorios.</p> : (
                <ul className="space-y-2">
                  {upcoming.map((r) => {
                    const d = daysUntil(r.nextDate);
                    const lim = nextLimit(r, v.mileage, perDay);
                    const kmLeft = lim?.kmLeft ?? null;
                    const limDays = lim?.date ? Math.round((lim.date.getTime() - Date.now()) / 86_400_000) : null;
                    const urgent = (limDays !== null && limDays <= 30) || (kmLeft !== null && kmLeft <= 1000);
                    return (
                      <li key={r.id} className="flex items-center gap-3 text-sm">
                        <IconTile icon={Wrench} color={urgent ? '#D65C5C' : '#7D877F'} size={34} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{label(r)}</span>
                          {lim?.date && r.nextDate && r.nextMileage && <span className="block text-xs font-semibold" style={{ color: urgent ? '#D65C5C' : undefined }}>Lo que llegue antes: {lim.by === 'date' ? 'la fecha' : `los km (aprox. ${formatDate(lim.date.toISOString().slice(0, 10))})`}</span>}
                          {lim?.by === 'km' && !r.nextDate && lim.date && <span className="block text-xs text-muted">Estimado según tu uso: {formatDate(lim.date.toISOString().slice(0, 10))}</span>}
                          <span className="text-xs text-muted">{[r.nextDate && `${formatDate(r.nextDate)} (${countdownLabel(d).toLowerCase()})`, r.nextMileage && `a los ${km(r.nextMileage)}${kmLeft !== null ? ` · ${kmLeft >= 0 ? `faltan ${km(kmLeft)}` : `pasado ${km(-kmLeft)}`}` : ''}`].filter(Boolean).join(' · ')}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <ChildSection<VehicleRecord> title="Últimos mantenimientos" icon={Wrench} def={vehicleRecordDef} items={maintenance.slice(0, 5)} emptyText="Sin mantenimientos registrados." renderRow={(r) => <RecordRow r={r} label={label(r)} />} />
          </div>
          <aside className="space-y-4">
            <section className="card p-4">
              <InfoGrid items={[
                { label: 'Versión', value: v.version },
                { label: 'Potencia', value: v.power ? `${v.power} CV` : undefined },
                { label: 'Color', value: v.color },
                { label: 'Compra', value: v.purchaseDate ? formatDate(v.purchaseDate) : undefined },
                { label: 'Precio de compra', value: v.purchasePrice ? formatMoney(v.purchasePrice) : undefined },
                { label: 'Valor actual', value: v.currentValue !== undefined ? formatMoney(v.currentValue) : undefined },
                { label: 'Motor', value: [v.engine, v.engineCode, v.displacement && `${v.displacement} cc`].filter(Boolean).join(' · ') || undefined },
                { label: 'Cambio', value: v.transmission },
                { label: 'Bastidor', value: v.vin },
              ]} />
              {v.info && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">{v.info}</p>}
            </section>
            <section className="card p-4">
              <h3 className="mb-2 font-bold">Coste de propiedad</h3>
              <InfoGrid items={[
                { label: 'Depreciación', value: v.purchasePrice && v.currentValue !== undefined ? formatMoney(own.depreciation) : 'Indica precio y valor actual' },
                { label: 'Uso (combustible + taller)', value: formatMoney(own.running) },
                { label: 'Total', value: <b>{formatMoney(own.total)}</b> },
                { label: 'Por mes', value: own.perMonth !== null ? formatMoney(own.perMonth) : undefined },
                { label: 'Por km', value: own.perKm !== null ? formatMoney(own.perKm) : undefined },
              ]} />
            </section>
            <LinkedDocuments type="vehicle" id={v.id} category="Vehículos" />
          </aside>
        </div>
      )}

      {tab === 'maintenance' && (
        <ChildSection<VehicleRecord> title="Historial de mantenimiento" icon={Wrench} def={vehicleRecordDef} items={maintenance} newInitial={{ vehicleId: v.id, mileage: v.mileage }} addLabel="Mantenimiento" emptyText="Aceite, filtros, neumáticos, ITV, seguro…" renderRow={(r) => <RecordRow r={r} label={label(r)} />} />
      )}

      {tab === 'breakdowns' && (
        <ChildSection<VehicleRecord> title="Averías" icon={AlertTriangle} def={breakdownDef} items={[...breakdowns].sort((a, b) => Number(a.status === 'fixed') - Number(b.status === 'fixed'))} newInitial={{ vehicleId: v.id, kind: 'breakdown', mileage: v.mileage, status: 'open' }} addLabel="Avería" emptyText="Registra síntomas, códigos OBD, diagnóstico, presupuesto y coste final."
          renderRow={(r) => <RowContent leading={<IconTile icon={AlertTriangle} color={optionColor(BREAKDOWN_STATUS, r.status ?? 'open')} size={36} />} title={r.title ?? 'Avería'} subtitle={[formatDate(r.date), r.mileage && km(r.mileage), r.obdCode, r.workshop].filter(Boolean).join(' · ')} meta={<Badge color={optionColor(BREAKDOWN_STATUS, r.status ?? 'open')}>{optionLabel(BREAKDOWN_STATUS, r.status ?? 'open')}</Badge>} trailing={r.cost ? <span className="font-bold tabular">{formatMoney(r.cost)}</span> : r.estimate ? <span className="text-sm text-muted tabular">≈ {formatMoney(r.estimate)}</span> : undefined} />} />
      )}

      {tab === 'parts' && (
        <div className="space-y-4">
          <ChildSection<VehicleRecord> title="Piezas" icon={Cog} def={partDef} items={parts} newInitial={{ vehicleId: v.id, kind: 'part', mileage: v.mileage }} addLabel="Pieza" emptyText="Marca, referencia, precio, km de montaje y garantía."
            renderRow={(r) => <RowContent leading={<IconTile icon={Cog} color="#7D877F" size={36} />} title={r.title ?? 'Pieza'} subtitle={[r.brand, r.reference, formatDate(r.date), r.mileage && km(r.mileage)].filter(Boolean).join(' · ')} meta={r.warrantyUntil ? <Badge color={(daysUntil(r.warrantyUntil) ?? 0) < 0 ? '#A39E93' : '#36A269'}><ShieldCheck size={10} /> {(daysUntil(r.warrantyUntil) ?? 0) < 0 ? 'Garantía vencida' : `Garantía hasta ${formatDate(r.warrantyUntil)}`}</Badge> : undefined} trailing={r.cost ? <span className="font-bold tabular">{formatMoney(r.cost)}</span> : undefined} />} />
          <ChildSection<VehicleRecord> title="Modificaciones" icon={Sparkles} def={modificationDef} items={mods} newInitial={{ vehicleId: v.id, kind: 'modification', planned: false }} addLabel="Modificación" emptyText="Realizadas o planificadas, con su coste."
            renderRow={(r) => <RowContent leading={<IconTile icon={Sparkles} color="#9A86C5" size={36} />} title={r.title ?? 'Modificación'} subtitle={formatDate(r.date)} meta={r.planned ? <Badge color="#8298C5">Planificada</Badge> : <Badge color="#36A269">Hecha</Badge>} trailing={r.cost ? <span className={r.planned ? 'text-muted tabular' : 'font-bold tabular'}>{formatMoney(r.cost)}</span> : undefined} />} />
        </div>
      )}

      {tab === 'fuel' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Repostajes" value={fuel.length} icon={Fuel} />
            <Stat label="Litros" value={stats.fuelLiters ? `${Math.round(stats.fuelLiters).toLocaleString('es-ES')} L` : '—'} />
            <Stat label="Gasto en combustible" value={formatMoney(stats.fuelCost)} />
          </div>
          <ChildSection<VehicleRecord> title="Repostajes" icon={Fuel} def={fuelDef} items={fuel} newInitial={{ vehicleId: v.id, kind: 'fuel', mileage: v.mileage, fullTank: true }} addLabel="Repostaje" emptyText="Registra tus repostajes para calcular el consumo."
            renderRow={(r) => <RowContent leading={<IconTile icon={Fuel} color="#5F95B5" size={36} />} title={`${r.liters?.toLocaleString('es-ES') ?? '?'} L${r.pricePerLiter ? ` · ${r.pricePerLiter.toLocaleString('es-ES', { minimumFractionDigits: 3 })} €/L` : ''}`} subtitle={[formatDate(r.date), km(r.mileage), r.fullTank ? 'Lleno' : 'Parcial'].join(' · ')} trailing={r.cost ? <span className="font-bold tabular">{formatMoney(r.cost)}</span> : undefined} />} />
        </div>
      )}

      {tab === 'stats' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="Consumo (L/100 km)" empty={stats.cons.length < 1}>
            <TrendChart data={stats.cons.map((c) => ({ label: fmt(c.date, 'd MMM yy'), l100: c.l100 }))} lines={[{ key: 'l100', name: 'L/100 km', color: '#5F95B5' }]} />
          </ChartCard>
          <ChartCard title="Gastos mensuales" empty={!monthly.length}>
            <BarsChart money stacked data={monthly} bars={[{ key: 'fuel', name: 'Combustible', color: '#5F95B5' }, { key: 'maintenance', name: 'Mantenimiento', color: '#D08A5C' }]} />
          </ChartCard>
          <ChartCard title="Gastos por categoría" empty={!byKind.length}>
            <DonutChart money data={byKind} />
          </ChartCard>
          <ChartCard title="Gastos anuales" empty={!yearly.length}>
            <BarsChart money data={yearly} bars={[{ key: 'total', name: 'Total', color: '#7D877F' }]} />
          </ChartCard>
          <ChartCard title="Evolución del kilometraje" empty={mileageSeries.length < 2}>
            <TrendChart area data={mileageSeries} lines={[{ key: 'km', name: 'Kilómetros', color: '#78998C' }]} />
          </ChartCard>
          <p className="self-end text-xs text-muted">El consumo se calcula entre repostajes con depósito lleno.</p>
        </div>
      )}
    </Page>
  );
}

function RecordRow({ r, label }: { r: VehicleRecord; label: string }) {
  return (
    <RowContent
      leading={<IconTile icon={r.kind === 'fuel' ? Fuel : Wrench} color={r.kind === 'fuel' ? '#5F95B5' : '#7D877F'} size={36} />}
      title={r.kind === 'fuel' ? `Repostaje · ${r.liters ?? '?'} L` : label}
      subtitle={[formatDate(r.date), r.mileage && km(r.mileage), r.workshop].filter(Boolean).join(' · ')}
      trailing={r.cost ? <span className="font-bold tabular">{formatMoney(r.cost)}</span> : undefined}
    />
  );
}
