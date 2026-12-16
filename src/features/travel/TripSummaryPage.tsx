import { useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Printer } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { BlobImage } from '@/components/ui/Media';
import { tripBudget } from '@/services/life/travel';
import { MOOD_EMOJI } from '@/services/life/health';
import { usePeople } from '@/services/people';
import { formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

/** Resumen final del viaje. «Imprimir / PDF» usa el diálogo del navegador (sin servicios externos). */
export default function TripSummaryPage() {
  const { id = '' } = useParams();
  const people = usePeople();
  const trip = useLiveQuery(() => db.trips.get(id), [id]);
  const items = useLiveQuery(() => db.tripItems.where('tripId').equals(id).toArray(), [id]) ?? [];
  const expenses = useLiveQuery(() => db.transactions.where('tripId').equals(id).toArray(), [id]) ?? [];
  const memories = useLiveQuery(() => db.memories.where('tripId').equals(id).sortBy('date'), [id]) ?? [];
  const journal = useLiveQuery(() => db.journal.where('tripId').equals(id).sortBy('date'), [id]) ?? [];
  if (!trip) return <Page><div className="h-60" /></Page>;
  const b = tripBudget(trip, expenses, trip.endDate ?? trip.startDate ?? '');
  const visited = items.filter((i) => (i.kind === 'activity' || i.kind === 'place') && i.done);
  const photos = [...memories.flatMap((m) => m.photoIds ?? []), ...journal.flatMap((j) => j.photoIds ?? [])].slice(0, 12);
  return (
    <Page>
      <PageHeader back={`/viajes/${id}`} title={`Resumen: ${trip.name}`} subtitle={[trip.startDate && formatDate(trip.startDate), trip.endDate && formatDate(trip.endDate)].filter(Boolean).join(' – ')} actions={<Button variant="primary" icon={Printer} onClick={() => window.print()} className="print:hidden">Imprimir / PDF</Button>} />
      <article className="space-y-5 rounded-3xl bg-surface p-5 shadow-soft print:shadow-none">
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><p className="text-xs text-muted">Días</p><p className="text-xl font-bold">{b.days}</p></div>
          <div><p className="text-xs text-muted">Gasto total</p><p className="text-xl font-bold tabular">{formatMoney(b.spent)}</p></div>
          <div><p className="text-xs text-muted">Media diaria</p><p className="text-xl font-bold tabular">{formatMoney(b.days ? Math.round(b.spent / b.days) : 0)}</p></div>
          <div><p className="text-xs text-muted">Presupuesto</p><p className="text-xl font-bold tabular">{trip.budget ? formatMoney(trip.budget) : '—'}</p></div>
        </section>
        {trip.participantIds?.length ? <p className="text-sm"><b>Con:</b> {trip.participantIds.map((p) => people.name(p)).join(', ')}</p> : null}
        {b.byCategory.length > 0 && <section><h2 className="mb-1 font-bold">Gasto por categoría</h2><ul className="text-sm">{b.byCategory.map((c) => <li key={c.category} className="flex justify-between border-b border-line py-1"><span>{c.category}</span><span className="tabular">{formatMoney(c.amount)}</span></li>)}</ul></section>}
        {visited.length > 0 && <section><h2 className="mb-1 font-bold">Lugares y actividades</h2><p className="text-sm">{visited.map((v) => v.title).join(' · ')}</p></section>}
        {photos.length > 0 && <section className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">{photos.map((p) => <BlobImage key={p} id={p} className="aspect-square rounded-xl" />)}</section>}
        {journal.length > 0 && (
          <section>
            <h2 className="mb-1 font-bold">Diario de viaje</h2>
            {journal.map((j) => <div key={j.id} className="mb-3 break-inside-avoid"><p className="text-xs text-muted">{formatDate(j.date)} {j.mood ? MOOD_EMOJI[j.mood] : ''}</p><p className="font-semibold">{j.title}</p><p className="text-sm whitespace-pre-line">{j.text}</p></div>)}
          </section>
        )}
        {memories.length > 0 && <section><h2 className="mb-1 font-bold">Recuerdos</h2><ul className="text-sm">{memories.map((m) => <li key={m.id}>{formatDate(m.date)} · {m.title}</li>)}</ul></section>}
      </article>
    </Page>
  );
}
