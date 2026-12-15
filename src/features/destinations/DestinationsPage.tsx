import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { Globe2, MapPin, Plane } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { destinationDef } from './def';
import { tripDef } from '@/features/travel/def';
import { DESTINATION_STATUS, PRIORITIES, PRIORITY_RANK, optionColor, optionLabel } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatMoney } from '@/utils/money';
import { updateRecord } from '@/database/repositories/base';
import { toast } from '@/components/ui/Toast';
import type { Destination } from '@/types/entities';
import type { NavigateFunction } from 'react-router';

function convertToTrip(d: Destination, nav: NavigateFunction) {
  if (d.tripId) return nav(`/viajes/${d.tripId}`);
  openForm(
    tripDef,
    { name: `Viaje a ${d.name}`, destination: [d.city ?? d.name, d.country].filter(Boolean).join(', '), city: d.city, country: d.country, budget: d.budget, photoIds: d.photoIds, description: d.description, notes: d.placesOfInterest, destinationId: d.id, status: 'planning' },
    async (tripId) => {
      await updateRecord('destinations', d.id, { status: 'planned', tripId });
      toast.success('Viaje creado a partir del destino');
      nav(`/viajes/${tripId}`);
    },
    'Convertir en viaje',
  );
}

export default function DestinationsPage() {
  const meta = MODULE_BY_KEY.destinations;
  const nav = useNavigate();
  const items = useLiveQuery(() => db.destinations.toArray(), []);
  return (
    <Page wide>
      <PageHeader title="Destinos" subtitle="Lugares que sueñas visitar" icon={meta.icon} color={meta.color} actions={<Button variant="primary" onClick={() => openForm(destinationDef)}>Nuevo destino</Button>} />
      <EntityList<Destination>
        def={destinationDef}
        items={items}
        viewKey="destinations"
        defaultView="grid"
        gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
        search={(d) => [d.name, d.city, d.country, d.description, d.placesOfInterest]}
        filters={[
          { key: 'status', label: 'Estado', options: DESTINATION_STATUS, get: (d) => d.status },
          { key: 'priority', label: 'Prioridad', options: PRIORITIES, get: (d) => d.priority },
        ]}
        sorts={[
          { key: 'priority', label: 'Prioridad', fn: (a, b) => (PRIORITY_RANK[b.priority ?? ''] ?? 0) - (PRIORITY_RANK[a.priority ?? ''] ?? 0) },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
          { key: 'budget', label: 'Presupuesto', fn: (a, b) => (a.budget ?? 0) - (b.budget ?? 0) },
        ]}
        extraActions={(d) => [{ label: d.tripId ? 'Ver viaje' : 'Convertir en viaje', icon: Plane, onSelect: () => convertToTrip(d, nav) }]}
        renderCard={(d) => (
          <div>
            <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-sky/30 to-sage/40">
              {d.photoIds?.[0] ? <BlobImage id={d.photoIds[0]} className="size-full" /> : <Globe2 className="absolute inset-0 m-auto text-white/80" size={42} />}
            </div>
            <div className="p-4">
              <div className="flex items-start justify-between gap-2 pr-6">
                <h3 className="font-bold">{d.name}</h3>
                <Badge color={optionColor(DESTINATION_STATUS, d.status)}>{optionLabel(DESTINATION_STATUS, d.status)}</Badge>
              </div>
              {(d.city || d.country) && <p className="mt-1 flex items-center gap-1 text-sm text-muted"><MapPin size={13} /> {[d.city, d.country].filter(Boolean).join(', ')}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {d.season && <Badge>{d.season}</Badge>}
                {d.budget ? <Badge>{formatMoney(d.budget)}</Badge> : null}
                {d.priority && <Badge color={optionColor(PRIORITIES, d.priority)}>{optionLabel(PRIORITIES, d.priority)}</Badge>}
              </div>
              <Button size="sm" variant="soft" icon={Plane} className="mt-3 w-full" onClick={(e) => { e.stopPropagation(); convertToTrip(d, nav); }}>{d.tripId ? 'Ver viaje' : 'Convertir en viaje'}</Button>
            </div>
          </div>
        )}
        renderRow={(d) => (
          <RowContent
            leading={d.photoIds?.[0] ? <BlobImage id={d.photoIds[0]} className="size-11 rounded-xl" /> : <IconTile icon={Globe2} color={meta.color} size={44} />}
            title={d.name}
            subtitle={[[d.city, d.country].filter(Boolean).join(', '), d.season, d.budget && formatMoney(d.budget)].filter(Boolean).join(' · ')}
            trailing={<Badge color={optionColor(DESTINATION_STATUS, d.status)}>{optionLabel(DESTINATION_STATUS, d.status)}</Badge>}
          />
        )}
        empty={{ icon: Globe2, title: 'Tu mapa de sueños', description: 'Guarda destinos que quieres visitar y conviértelos en viajes cuando llegue el momento.', color: meta.color }}
      />
    </Page>
  );
}
