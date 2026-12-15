import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { CalendarDays, MapPin, Plane, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { ContactChips } from '@/components/shared/Pickers';
import { openForm } from '@/components/shared/formStore';
import { tripDef } from './def';
import { TRIP_STATUS, optionColor, optionLabel } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { countdownLabel, daysUntil, formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { Trip } from '@/types/entities';

export function tripDates(t: Trip) {
  if (!t.startDate) return 'Sin fechas';
  return t.endDate && t.endDate !== t.startDate ? `${formatDate(t.startDate)} – ${formatDate(t.endDate)}` : formatDate(t.startDate);
}

export default function TripsPage() {
  const meta = MODULE_BY_KEY.travel;
  const nav = useNavigate();
  const trips = useLiveQuery(() => db.trips.toArray(), []);
  return (
    <Page wide>
      <PageHeader title="Viajes" subtitle="Planifica, organiza y recuerda tus viajes" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(tripDef, undefined, (id) => nav(`/viajes/${id}`))}>Nuevo viaje</Button>} />
      <EntityList<Trip>
        def={tripDef}
        items={trips}
        viewKey="trips"
        defaultView="grid"
        gridClassName="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
        onOpen={(t) => nav(`/viajes/${t.id}`)}
        search={(t) => [t.name, t.destination, t.city, t.country, t.description]}
        filters={[{ key: 'status', label: 'Estado', options: TRIP_STATUS, get: (t) => t.status }]}
        sorts={[
          { key: 'date', label: 'Próximos primero', fn: (a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999') },
          { key: 'recent', label: 'Más recientes', fn: (a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? '') },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
        ]}
        renderCard={(t) => {
          const d = daysUntil(t.startDate);
          return (
            <div>
              <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-sky/40 to-forest/40">
                {t.photoIds?.[0] ? <BlobImage id={t.photoIds[0]} className="size-full" /> : <Plane className="absolute inset-0 m-auto text-white/80" size={44} />}
                {d !== null && d >= 0 && t.status !== 'cancelled' && t.status !== 'finished' && (
                  <span className="glass absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-xs font-bold">{countdownLabel(d)}</span>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2 pr-6">
                  <h3 className="font-bold">{t.name}</h3>
                  <Badge color={optionColor(TRIP_STATUS, t.status)}>{optionLabel(TRIP_STATUS, t.status)}</Badge>
                </div>
                {t.destination && <p className="mt-1 flex items-center gap-1 text-sm text-ink-2"><MapPin size={13} /> {t.destination}</p>}
                <p className="mt-1 flex items-center gap-1 text-xs text-muted"><CalendarDays size={13} /> {tripDates(t)}</p>
                <div className="mt-3 flex items-center justify-between">
                  <ContactChips ids={t.participantIds} />
                  {t.budget ? <span className="text-sm font-semibold tabular">{formatMoney(t.budget)}</span> : null}
                </div>
              </div>
            </div>
          );
        }}
        renderRow={(t) => (
          <RowContent
            leading={t.photoIds?.[0] ? <BlobImage id={t.photoIds[0]} className="size-11 rounded-xl" /> : <IconTile icon={Plane} color={meta.color} size={44} />}
            title={t.name}
            subtitle={`${t.destination ? `${t.destination} · ` : ''}${tripDates(t)}`}
            trailing={<Badge color={optionColor(TRIP_STATUS, t.status)}>{optionLabel(TRIP_STATUS, t.status)}</Badge>}
          />
        )}
        empty={{ icon: Plane, title: 'Tu próximo viaje empieza aquí', description: 'Organiza itinerario, alojamiento, transporte, equipaje y gastos en un solo lugar.', color: meta.color }}
      />
    </Page>
  );
}
