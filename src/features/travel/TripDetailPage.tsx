import { useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Compass, FileText, Copy, BedDouble, Camera, CheckSquare2, ClipboardList, Luggage, MapPin, Pencil, PiggyBank, Plane, Plus, Route, Trash2, Ticket, Clock } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, CheckCircle, Segmented } from '@/components/ui/Field';
import { ProgressBar } from '@/components/ui/Progress';
import { EmptyState } from '@/components/ui/EmptyState';
import { BlobImage } from '@/components/ui/Media';
import { Stat } from '@/components/ui/Card';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { ChildSection } from '@/components/shared/ChildSection';
import { RowContent, IconTile } from '@/components/shared/EntityList';
import { LinkedDocuments, LinkedExpenses } from '@/components/shared/LinkedRecords';
import { ContactChips } from '@/components/shared/Pickers';
import { Lightbox } from '@/components/shared/Lightbox';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, setField } from '@/components/shared/actions';
import { tripDef, tripItemDefs } from './def';
import { tripDates } from './TripsPage';
import { memoryDef } from '@/features/memories/def';
import { savingsDef } from '@/features/savings/def';
import { goalDef } from '@/features/goals/def';
import { savedAmount } from '@/features/savings/service';
import { TRIP_STATUS, PACKING_CATEGORIES, optionColor, optionLabel } from '@/constants/options';
import { countdownLabel, daysUntil, formatDate, formatTime, capitalize, fmt } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { updateRecord } from '@/database/repositories/base';
import type { TripItem } from '@/types/entities';
import { prompt } from '@/components/ui/Prompt';
import { toast } from '@/components/ui/Toast';
import { Menu } from '@/components/ui/Menu';
import { applyTripTemplate, saveTripTemplate, tripBudget } from '@/services/life/travel';

function TemplateMenu({ tripId, onSave }: { tripId: string; onSave: () => void }) {
  const templates = useLiveQuery(() => db.templates.where('kind').equals('trip').toArray(), []) ?? [];
  return (
    <Menu label="Plantillas" trigger={(open) => <Button size="sm" variant="ghost" icon={Copy} onClick={open}>Plantillas</Button>}
      items={[{ label: 'Guardar como plantilla', onSelect: onSave }, ...(templates.length ? ['divider' as const, ...templates.map((t) => ({ label: `Aplicar «${t.name}»`, onSelect: async () => { const n = await applyTripTemplate(t.id, tripId); toast.success(n ? `${n} elementos añadidos` : 'No había elementos nuevos'); } }))] : [])]} />
  );
}

type Tab = 'summary' | 'itinerary' | 'logistics' | 'packing' | 'todo' | 'money' | 'memories';
const TABS: { value: Tab; label: string }[] = [
  { value: 'summary', label: 'Resumen' },
  { value: 'itinerary', label: 'Itinerario' },
  { value: 'logistics', label: 'Logística' },
  { value: 'packing', label: 'Equipaje' },
  { value: 'todo', label: 'Pendientes' },
  { value: 'money', label: 'Gastos' },
  { value: 'memories', label: 'Recuerdos' },
];

const toggle = (i: TripItem) => updateRecord('tripItems', i.id, { done: i.done ? 0 : 1 });

export default function TripDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('summary');
  const [lightbox, setLightbox] = useState<number | null>(null);
  const trip = useLiveQuery(async () => (await db.trips.get(id)) ?? null, [id]);
  const itemsRaw = useLiveQuery(() => db.tripItems.where('tripId').equals(id).toArray(), [id]);
  const items = useMemo(() => itemsRaw ?? [], [itemsRaw]);
  const expenses = useLiveQuery(() => db.transactions.where('tripId').equals(id).toArray(), [id]) ?? [];
  const memories = useLiveQuery(() => db.memories.where('tripId').equals(id).reverse().sortBy('date'), [id]) ?? [];
  const savings = useLiveQuery(() => db.savings.where('tripId').equals(id).toArray(), [id]) ?? [];
  const goals = useLiveQuery(() => db.goals.where('tripId').equals(id).toArray(), [id]) ?? [];
  const movements = useLiveQuery(() => db.savingsMovements.toArray(), []) ?? [];

  const by = useMemo(() => {
    const g: Record<string, TripItem[]> = { activity: [], lodging: [], transport: [], packing: [], place: [], todo: [] };
    for (const i of items) g[i.kind]?.push(i);
    const byDate = (a: TripItem, b: TripItem) => `${a.date ?? '9999'}${a.time ?? ''}`.localeCompare(`${b.date ?? '9999'}${b.time ?? ''}`);
    Object.values(g).forEach((l) => l.sort(byDate));
    return g;
  }, [items]);

  if (trip === undefined) return <Page><div className="h-60" /></Page>;
  if (!trip) return <Page><EmptyState icon={Plane} title="Viaje no encontrado" action={<Button onClick={() => nav('/viajes')}>Volver</Button>} /></Page>;

  const spent = expenses.reduce((a, t) => a + t.amount, 0);
  const d = daysUntil(trip.startDate);
  const packed = by.packing.filter((i) => i.done).length;
  const todosDone = by.todo.filter((i) => i.done).length;
  const memoryPhotos = memories.flatMap((m) => m.photoIds ?? []);

  // Itinerario agrupado por día (actividades + transportes + alojamiento)
  const timeline = [...by.activity, ...by.transport, ...by.lodging].sort((a, b) => `${a.date ?? '9999'}${a.time ?? ''}`.localeCompare(`${b.date ?? '9999'}${b.time ?? ''}`));
  const days = new Map<string, TripItem[]>();
  for (const i of timeline) {
    const k = i.date ?? 'Sin fecha';
    days.set(k, [...(days.get(k) ?? []), i]);
  }

  const itemIcon = (i: TripItem) => (i.kind === 'lodging' ? BedDouble : i.kind === 'transport' ? Plane : Ticket);

  return (
    <Page>
      <DetailHero
        back="/viajes"
        photos={trip.photoIds}
        color="#5F95B5"
        title={trip.name}
        subtitle={<>{trip.destination && <span className="inline-flex items-center gap-1"><MapPin size={14} /> {trip.destination} · </span>}{tripDates(trip)}</>}
        badges={<>
          <Badge variant="solid" color={optionColor(TRIP_STATUS, trip.status)}>{optionLabel(TRIP_STATUS, trip.status)}</Badge>
          {d !== null && d >= 0 && trip.status !== 'finished' && trip.status !== 'cancelled' && <Badge variant="solid" color="#2C3A33">{countdownLabel(d)}</Badge>}
        </>}
        actions={<>
          <IconButton icon={Compass} label="Modo viaje" size="sm" onClick={() => nav('/viajes/modo')} />
          <IconButton icon={FileText} label="Resumen final" size="sm" onClick={() => nav(`/viajes/${trip.id}/resumen`)} />
          <IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(tripDef, trip)} />
          <IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('trips', [trip.id], { onDone: () => nav('/viajes') })} />
        </>}
      />

      <div className="-mx-4 mb-4 overflow-x-auto px-4 scrollbar-none">
        <Segmented value={tab} onChange={setTab} options={TABS} layoutId="trip-tabs" className="min-w-max" />
      </div>

      {tab === 'summary' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label={d !== null && d < 0 ? 'Hace' : 'Faltan'} value={d === null ? '—' : `${Math.abs(d)} días`} color="#5F95B5" icon={Clock} />
              <Stat label="Gastado" value={formatMoney(spent)} hint={trip.budget ? `de ${formatMoney(trip.budget)}` : undefined} />
              <Stat label="Equipaje" value={by.packing.length ? `${packed}/${by.packing.length}` : '—'} icon={Luggage} />
              <Stat label="Pendientes" value={by.todo.length ? `${todosDone}/${by.todo.length}` : '—'} icon={CheckSquare2} />
            </div>
            {!!trip.budget && (
              <section className="card p-4">
                <div className="mb-2 flex justify-between text-sm"><span className="font-semibold">Presupuesto</span><span className="tabular">{formatMoney(spent)} / {formatMoney(trip.budget)}</span></div>
                <ProgressBar value={(spent / trip.budget) * 100} color={spent > trip.budget ? 'var(--danger)' : '#5F95B5'} showOver />
                <p className="mt-1.5 text-xs text-muted">{spent > trip.budget ? `Te has excedido en ${formatMoney(spent - trip.budget)}` : `Quedan ${formatMoney(trip.budget - spent)}`}</p>
              </section>
            )}
            <section className="card p-4">
              <h3 className="mb-3 font-bold">Próximo en el itinerario</h3>
              {timeline.length === 0 ? <p className="text-sm text-muted">Aún no hay itinerario. Añade actividades, transporte o alojamiento.</p> : (
                <ul className="space-y-2">
                  {timeline.slice(0, 4).map((i) => {
                    const Icon = itemIcon(i);
                    return <li key={i.id} className="flex items-center gap-3"><IconTile icon={Icon} color="#5F95B5" size={34} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{i.title}</span><span className="text-xs text-muted">{i.date ? formatDate(i.date) : 'Sin fecha'}{i.time ? ` · ${formatTime(i.time)}` : ''}</span></span></li>;
                  })}
                </ul>
              )}
            </section>
            {(trip.description || trip.notes) && <section className="card space-y-2 p-4">{trip.description && <p className="whitespace-pre-wrap">{trip.description}</p>}{trip.notes && <p className="rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">{trip.notes}</p>}</section>}
          </div>
          <aside className="space-y-4">
            <section className="card p-4">
              <InfoGrid items={[
                { label: 'Ciudad', value: trip.city },
                { label: 'País', value: trip.country },
                { label: 'Inicio', value: trip.startDate ? formatDate(trip.startDate) : undefined },
                { label: 'Fin', value: trip.endDate ? formatDate(trip.endDate) : undefined },
              ]} />
              {!!trip.participantIds?.length && <div className="mt-3"><p className="mb-1 text-xs font-semibold text-muted">Participantes</p><ContactChips ids={trip.participantIds} size={32} /></div>}
              <div className="mt-4 flex flex-wrap gap-2">
                {trip.status !== 'finished' && <Button size="sm" variant="soft" onClick={() => setField('trips', trip.id, { status: 'finished' })}>Marcar como realizado</Button>}
              </div>
            </section>
            <section className="card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-bold"><PiggyBank size={17} className="text-muted" /> Ahorro</h3>
                <Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(savingsDef, { name: trip.name, tripId: trip.id, target: trip.budget, targetDate: trip.startDate, icon: '✈️' })}>Hucha</Button>
              </div>
              {savings.length === 0 ? <p className="text-sm text-muted">Crea una hucha para ahorrar para este viaje.</p> : savings.map((s) => {
                const saved = savedAmount(movements, s.id);
                return (
                  <Link key={s.id} to={`/huchas/${s.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
                    <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{s.icon} {s.name}</span><span className="tabular">{formatMoney(saved)} / {formatMoney(s.target)}</span></div>
                    <ProgressBar value={(saved / (s.target || 1)) * 100} color={s.color ?? '#E09BA8'} height={6} />
                  </Link>
                );
              })}
              {goals.map((g) => <Link key={g.id} to={`/objetivos/${g.id}`} className="mt-2 block rounded-lg px-1 py-1 text-sm hover:bg-surface-2">🎯 {g.title}</Link>)}
              {goals.length === 0 && <button type="button" className="mt-2 text-xs font-semibold text-accent-strong" onClick={() => openForm(goalDef, { title: `Viajar: ${trip.name}`, tripId: trip.id, deadline: trip.startDate, category: 'Viajes' })}>+ Crear objetivo relacionado</button>}
            </section>
          </aside>
        </div>
      )}

      {tab === 'itinerary' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={Plus} onClick={() => openForm(tripItemDefs.activity, { tripId: trip.id, date: trip.startDate })}>Actividad</Button>
            <Button variant="secondary" icon={Plane} onClick={() => openForm(tripItemDefs.transport, { tripId: trip.id, date: trip.startDate })}>Transporte</Button>
            <Button variant="secondary" icon={BedDouble} onClick={() => openForm(tripItemDefs.lodging, { tripId: trip.id, date: trip.startDate, endDate: trip.endDate })}>Alojamiento</Button>
          </div>
          {days.size === 0 ? <EmptyState icon={Route} title="Itinerario vacío" description="Organiza tu viaje día a día." color="#5F95B5" compact /> : [...days.entries()].map(([day, list]) => (
            <ChildSection<TripItem>
              key={day}
              title={day === 'Sin fecha' ? 'Sin fecha' : capitalize(fmt(day, "EEEE d 'de' MMMM"))}
              icon={Route}
              def={tripItemDefs.activity}
              items={list}
              renderRow={(i) => {
                const Icon = itemIcon(i);
                return (
                  <RowContent
                    leading={<IconTile icon={Icon} color={i.kind === 'activity' ? '#5F95B5' : i.kind === 'transport' ? '#9A86C5' : '#D08A5C'} size={36} />}
                    title={i.title}
                    subtitle={[i.time && formatTime(i.time), i.kind === 'transport' && [i.origin, i.location].filter(Boolean).join(' → '), i.kind !== 'transport' && i.location, i.duration, i.reference && `Ref. ${i.reference}`].filter(Boolean).join(' · ')}
                    trailing={i.price ? <span className="text-sm font-semibold tabular">{formatMoney(i.price)}</span> : undefined}
                  />
                );
              }}
              extraActions={(i) => [{ label: 'Editar como ' + tripItemDefs[i.kind].singular, icon: Pencil, onSelect: () => openForm(tripItemDefs[i.kind], i) }]}
            />
          ))}
        </div>
      )}

      {tab === 'logistics' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChildSection<TripItem> title="Transporte" icon={Plane} def={tripItemDefs.transport} items={by.transport} newInitial={{ tripId: trip.id, kind: 'transport', transportType: 'Avión', date: trip.startDate }} addLabel="Transporte" emptyText="Añade vuelos, trenes, alquiler de coche…"
            renderRow={(i) => <RowContent leading={<IconTile icon={Plane} color="#9A86C5" size={36} />} title={`${i.transportType ?? ''} · ${i.title}`} subtitle={[i.date && formatDate(i.date), i.time && formatTime(i.time), [i.origin, i.location].filter(Boolean).join(' → '), i.reference].filter(Boolean).join(' · ')} trailing={i.price ? <span className="text-sm font-semibold tabular">{formatMoney(i.price)}</span> : undefined} />} />
          <ChildSection<TripItem> title="Alojamiento" icon={BedDouble} def={tripItemDefs.lodging} items={by.lodging} newInitial={{ tripId: trip.id, kind: 'lodging', date: trip.startDate, endDate: trip.endDate }} addLabel="Alojamiento" emptyText="Añade hoteles o apartamentos."
            renderRow={(i) => <RowContent leading={<IconTile icon={BedDouble} color="#D08A5C" size={36} />} title={i.title} subtitle={[i.date && `${formatDate(i.date)}${i.endDate ? ` – ${formatDate(i.endDate)}` : ''}`, i.address, i.reference && `Reserva ${i.reference}`].filter(Boolean).join(' · ')} trailing={i.price ? <span className="text-sm font-semibold tabular">{formatMoney(i.price)}</span> : undefined} />} />
          <ChildSection<TripItem> title="Lugares que visitar" icon={MapPin} def={tripItemDefs.place} items={by.place} newInitial={{ tripId: trip.id, kind: 'place', done: 0 }} addLabel="Lugar" emptyText="Apunta los sitios que no te quieres perder."
            renderRow={(i) => <><CheckCircle checked={!!i.done} onChange={() => toggle(i)} label="Visitado" /><RowContent title={i.title} strike={!!i.done} subtitle={i.address} /></>} />
          <LinkedDocuments type="trip" id={trip.id} title="Documentos del viaje" category="Viajes" />
        </div>
      )}

      {tab === 'packing' && (
        <div className="space-y-4">
          <section className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-bold"><Luggage size={17} className="text-muted" /> Equipaje</h3>
              <div className="flex gap-1.5">
                <TemplateMenu tripId={trip.id} onSave={async () => { const v = await prompt({ title: 'Guardar como plantilla', description: 'Se guardan el equipaje y las tareas previas (sin fechas ni gastos).', fields: [{ name: 'name', label: 'Nombre', type: 'text', required: true }], initial: { name: trip.name } }); if (v) { await saveTripTemplate(trip, v.name as string); toast.success('Plantilla guardada'); } }} />
                <Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(tripItemDefs.packing, { tripId: trip.id })}>Elemento</Button>
              </div>
            </div>
            <ProgressBar value={by.packing.length ? (packed / by.packing.length) * 100 : 0} color="#5F95B5" />
            <p className="mt-1 text-xs text-muted">{packed} de {by.packing.length} preparados</p>
          </section>
          {by.packing.length === 0 ? <EmptyState icon={Luggage} title="Lista de equipaje vacía" description="Añade lo que necesitas llevar, organizado por categorías." color="#5F95B5" compact /> : (
            <div className="grid gap-4 md:grid-cols-2">
              {[...PACKING_CATEGORIES, ...new Set(by.packing.map((p) => p.packingCategory ?? 'Otros').filter((c) => !PACKING_CATEGORIES.includes(c)))].map((cat) => {
                const list = by.packing.filter((p) => (p.packingCategory ?? 'Otros') === cat);
                if (!list.length) return null;
                return (
                  <ChildSection<TripItem> key={cat} title={cat} def={tripItemDefs.packing} items={list}
                    renderRow={(i) => <><CheckCircle checked={!!i.done} onChange={() => toggle(i)} label="Preparado" /><RowContent title={i.title} strike={!!i.done} /></>} />
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'todo' && (
        <ChildSection<TripItem> title="Tareas antes del viaje" icon={ClipboardList} def={tripItemDefs.todo} items={[...by.todo].sort((a, b) => (a.done ?? 0) - (b.done ?? 0))} newInitial={{ tripId: trip.id, kind: 'todo', done: 0 }} addLabel="Tarea" emptyText="Reservas, documentación, vacunas, cambio de moneda…"
          renderRow={(i) => <><CheckCircle checked={!!i.done} onChange={() => toggle(i)} /><RowContent title={i.title} strike={!!i.done} subtitle={i.date ? `Antes del ${formatDate(i.date)}` : undefined} /></>} />
      )}

      {tab === 'money' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Gastado" value={formatMoney(spent)} color="#D65C5C" />
            <Stat label="Presupuesto" value={trip.budget ? formatMoney(trip.budget) : '—'} />
            <Stat label="Reservas previstas" value={formatMoney(items.reduce((a, i) => a + (i.price ?? 0), 0))} hint="Suma de precios del itinerario" />
          </div>
          {(() => {
            const tb = tripBudget(trip, expenses);
            return (
              <section className="card p-4">
                <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><span>Presupuesto diario: <b className="tabular">{tb.dailyBudget ? formatMoney(tb.dailyBudget) : '—'}</b></span><span>Media real: <b className="tabular">{formatMoney(tb.avgPerDay)}</b> / día</span></div>
                {tb.byCategory.map((c) => <div key={c.category} className="mb-1.5"><div className="flex justify-between text-sm"><span>{c.category}</span><span className="tabular">{formatMoney(c.amount)}{c.budget ? ` / ${formatMoney(c.budget)}` : ''}</span></div>{c.budget ? <ProgressBar value={(c.amount / c.budget) * 100} height={5} color={c.amount > c.budget ? '#D65C5C' : '#5F95B5'} /> : null}</div>)}
                {expenses.some((e) => e.originalCurrency) && <p className="mt-2 text-xs text-muted">Gastos en otra moneda: {expenses.filter((e) => e.originalCurrency).map((e) => `${e.title} ${formatMoney(e.originalAmount, e.originalCurrency)} → ${formatMoney(e.amount)}`).join(' · ')}</p>}
              </section>
            );
          })()}
          <LinkedExpenses field="tripId" id={trip.id} defaults={{ category: 'Viajes' }} title="Gastos del viaje" />
        </div>
      )}

      {tab === 'memories' && (
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold"><Camera size={17} className="text-muted" /> Recuerdos</h3>
            <Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(memoryDef, { tripId: trip.id, title: trip.name, location: trip.destination, category: 'Viajes', date: trip.startDate })}>Recuerdo</Button>
          </div>
          {memories.length === 0 ? <p className="text-sm text-muted">Guarda fotos y momentos de este viaje.</p> : (
            <>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
                {memoryPhotos.map((p, i) => <BlobImage key={p} id={p} className="aspect-square cursor-zoom-in rounded-xl" onClick={() => setLightbox(i)} />)}
              </div>
              <ul className="mt-3 space-y-1">
                {memories.map((m) => <li key={m.id}><Link to={`/recuerdos?open=${m.id}`} className="block rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2"><span className="font-semibold">{m.title}</span> <span className="text-muted">· {formatDate(m.date)}</span></Link></li>)}
              </ul>
            </>
          )}
          <Lightbox photos={memoryPhotos} index={lightbox} onChange={setLightbox} />
        </section>
      )}
    </Page>
  );
}
