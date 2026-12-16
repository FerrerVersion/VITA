import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { Car, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { vehicleDef } from './def';
import { MODULE_BY_KEY } from '@/constants/modules';
import type { Vehicle } from '@/types/entities';
import { ownershipCost, vehicleStats } from './stats';
import { formatMoney } from '@/utils/money';

/** Comparador de vehículos con los datos registrados (sin estimaciones externas). */
function Comparator({ vehicles }: { vehicles: Vehicle[] }) {
  const records = useLiveQuery(() => db.vehicleRecords.toArray(), []) ?? [];
  const rows = vehicles.map((v) => {
    const rs = records.filter((r) => r.vehicleId === v.id);
    return { v, s: vehicleStats(rs), o: ownershipCost(v, rs) };
  });
  const line = (label: string, f: (r: (typeof rows)[number]) => string) => (
    <tr className="border-t border-line"><th className="py-2 pr-3 text-left font-medium text-muted">{label}</th>{rows.map((r) => <td key={r.v.id} className="py-2 pr-3 tabular">{f(r)}</td>)}</tr>
  );
  return (
    <section className="card mt-6 overflow-x-auto p-4">
      <h2 className="mb-2 font-bold">Comparador</h2>
      <table className="w-full min-w-[420px] text-sm">
        <thead><tr><th />{rows.map((r) => <th key={r.v.id} className="pb-2 pr-3 text-left">{vehicleName(r.v)}</th>)}</tr></thead>
        <tbody>
          {line('Kilometraje', (r) => km(r.v.mileage) ?? '—')}
          {line('Consumo medio', (r) => (r.s.avgConsumption !== null ? `${r.s.avgConsumption.toLocaleString('es-ES')} L/100` : '—'))}
          {line('Combustible', (r) => formatMoney(r.s.fuelCost))}
          {line('Mantenimiento', (r) => formatMoney(r.s.maintenanceCost))}
          {line('Coste por km', (r) => (r.o.perKm !== null ? formatMoney(r.o.perKm) : '—'))}
          {line('Coste por mes', (r) => (r.o.perMonth !== null ? formatMoney(r.o.perMonth) : '—'))}
          {line('Coste de propiedad', (r) => formatMoney(r.o.total))}
        </tbody>
      </table>
    </section>
  );
}

export const vehicleName = (v: Vehicle) => `${v.brand} ${v.model}${v.version ? ` ${v.version}` : ''}`;
const km = (n?: number) => (n ? `${n.toLocaleString('es-ES')} km` : undefined);

export default function VehiclesPage() {
  const meta = MODULE_BY_KEY.vehicles;
  const nav = useNavigate();
  const vehicles = useLiveQuery(() => db.vehicles.toArray(), []);
  return (
    <Page wide>
      <PageHeader title="Vehículos" subtitle="Mantenimiento, repostajes y costes" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(vehicleDef, undefined, (id) => nav(`/vehiculos/${id}`))}>Nuevo vehículo</Button>} />
      <EntityList<Vehicle>
        def={vehicleDef}
        items={vehicles}
        viewKey="vehicles"
        defaultView="grid"
        gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
        onOpen={(v) => nav(`/vehiculos/${v.id}`)}
        search={(v) => [v.brand, v.model, v.plate, v.version]}
        sorts={[{ key: 'name', label: 'Nombre', fn: (a, b) => vehicleName(a).localeCompare(vehicleName(b)) }]}
        renderCard={(v) => (
          <div>
            <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-ink-2/20 to-sky/30">
              {v.photoIds?.[0] ? <BlobImage id={v.photoIds[0]} className="size-full" /> : <Car className="absolute inset-0 m-auto text-white/80" size={48} />}
            </div>
            <div className="p-4">
              <h3 className="font-bold">{vehicleName(v)}</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {v.plate && <Badge variant="outline">{v.plate}</Badge>}
                {v.year && <Badge>{v.year}</Badge>}
                {v.mileage ? <Badge>{km(v.mileage)}</Badge> : null}
                {v.fuel && <Badge>{v.fuel}</Badge>}
              </div>
            </div>
          </div>
        )}
        renderRow={(v) => (
          <RowContent
            leading={v.photoIds?.[0] ? <BlobImage id={v.photoIds[0]} className="size-11 rounded-xl" /> : <IconTile icon={Car} color={meta.color} size={44} />}
            title={vehicleName(v)}
            subtitle={[v.plate, v.year, km(v.mileage)].filter(Boolean).join(' · ')}
          />
        )}
        empty={{ icon: Car, title: 'Sin vehículos', description: 'Lleva el control de revisiones, ITV, seguro, repostajes y consumo.', color: meta.color }}
      />
      {vehicles && vehicles.length > 1 && <Comparator vehicles={vehicles} />}
    </Page>
  );
}
