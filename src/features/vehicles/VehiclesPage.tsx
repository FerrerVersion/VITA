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
    </Page>
  );
}
