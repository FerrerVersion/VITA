import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { BedDouble, BookHeart, Luggage, MapPin, Plane, Plus, Ticket, Wallet } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { CheckCircle, Select } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/Progress';
import { EmptyState } from '@/components/ui/EmptyState';
import { prompt } from '@/components/ui/Prompt';
import { toast } from '@/components/ui/Toast';
import { setField } from '@/components/shared/actions';
import { openForm } from '@/components/shared/formStore';
import { memoryDef } from '@/features/memories/def';
import { newJournalEntry } from '@/features/journal/JournalPage';
import { addTripExpense, currentTrip, isTripActive, tripBudget } from '@/services/life/travel';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, countdownLabel, daysUntil, fmt, formatDate, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

/** Modo viaje: lo esencial del día mientras estás de viaje, pensado para el móvil. */
export default function TripModePage() {
  const meta = MODULE_BY_KEY.tripMode;
  const nav = useNavigate();
  const today = todayISO();
  const [pick, setPick] = useState('');
  const auto = useLiveQuery(() => currentTrip(today), [today]);
  const trips = useLiveQuery(() => db.trips.filter((t) => t.status !== 'cancelled').toArray(), []) ?? [];
  const tripId = pick || auto?.trip?.id || '';
  const trip = trips.find((t) => t.id === tripId);
  const items = useLiveQuery(() => (tripId ? db.tripItems.where('tripId').equals(tripId).toArray() : []), [tripId]) ?? [];
  const expenses = useLiveQuery(() => (tripId ? db.transactions.where('tripId').equals(tripId).toArray() : []), [tripId]) ?? [];
  if (!auto) return <Page><div className="h-60" /></Page>;
  if (!trip) return <Page><PageHeader title="Modo viaje" icon={meta.icon} color={meta.color} /><EmptyState icon={Plane} title="No hay viajes en curso ni próximos" description="Crea un viaje con fechas para usar el modo viaje." color={meta.color} action={<Button onClick={() => nav('/viajes')}>Ir a Viajes</Button>} /></Page>;
  const active = isTripActive(trip, today);
  const b = tripBudget(trip, expenses, today);
  const todayItems = items.filter((i) => (i.kind === 'activity' || i.kind === 'transport' || i.kind === 'lodging') && (i.date === today || (i.kind === 'lodging' && i.date && i.date <= today && (i.endDate ?? i.date) >= today))).sort((a, c) => (a.time ?? '99').localeCompare(c.time ?? '99'));
  const nextTransport = items.filter((i) => i.kind === 'transport' && (i.date ?? '') >= today && !i.done).sort((a, c) => `${a.date}${a.time}`.localeCompare(`${c.date}${c.time}`))[0];
  const packing = items.filter((i) => i.kind === 'packing');
  const todos = items.filter((i) => i.kind === 'todo' && !i.done);

  const quickExpense = async () => {
    const v = await prompt({
      title: 'Gasto del viaje',
      fields: [
        { name: 'title', label: 'Concepto', type: 'text', required: true },
        { name: 'amount', label: 'Importe', type: 'money', required: true, suffix: ' ' },
        ...(trip.currencies?.length ? [{ name: 'currency', label: 'Moneda', type: 'select' as const, options: [{ value: '', label: 'Moneda principal' }, ...trip.currencies.map((c) => ({ value: c.code, label: `${c.code} (1 = ${c.rate})` }))] }] : []),
        { name: 'category', label: 'Categoría', type: 'select', options: ['Viajes', 'Alojamiento', 'Transporte', 'Comida', 'Actividades', 'Compras', 'Otros'].map((c) => ({ value: c, label: c })) },
        { name: 'accountId', label: 'Cuenta', type: 'account' },
      ],
      initial: { category: 'Comida' },
      submitLabel: 'Añadir gasto',
    });
    if (!v) return;
    await addTripExpense(trip, { title: v.title as string, amount: v.amount as number, currency: (v.currency as string) || undefined, category: v.category as string, accountId: v.accountId as string | undefined });
    toast.success('Gasto añadido');
  };

  return (
    <Page>
      <section className="relative mb-4 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#4F86B0,#2E5E86)] p-5 text-white shadow-lift">
        <p className="text-sm opacity-90">{active ? `Día ${b.elapsed} de ${b.days}` : `Empieza ${countdownLabel(daysUntil(trip.startDate!))}`}</p>
        <h1 className="text-2xl font-bold">{trip.name}</h1>
        <p className="flex items-center gap-1 text-sm opacity-90"><MapPin size={14} /> {trip.destination ?? trip.city ?? ''} · {capitalize(fmt(today, "EEEE d 'de' MMMM"))}</p>
        {trips.length > 1 && <Select aria-label="Cambiar de viaje" value={tripId} onChange={(e) => setPick(e.target.value)} options={trips.map((t) => ({ value: t.id, label: t.name }))} className="mt-3 h-9 border-white/30 bg-white/15 text-sm text-white" />}
      </section>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button variant="primary" icon={Wallet} onClick={quickExpense}>Gasto</Button>
        <Button variant="secondary" icon={BookHeart} onClick={async () => nav(`/diario/${await newJournalEntry('travel', { tripId: trip.id, location: trip.destination })}`)}>Diario</Button>
        <Button variant="secondary" icon={Plus} onClick={() => openForm(memoryDef, { tripId: trip.id, location: trip.destination, category: 'Viajes', date: today })}>Recuerdo</Button>
        <Button variant="secondary" icon={Plane} onClick={() => nav(`/viajes/${trip.id}`)}>Ver viaje</Button>
      </div>
      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Gastado hoy" value={formatMoney(b.spentToday)} hint={b.dailyBudget ? `de ${formatMoney(b.dailyBudget)} al día` : undefined} color={b.dailyBudget && b.spentToday > b.dailyBudget ? '#D65C5C' : undefined} />
        <Stat label="Total del viaje" value={formatMoney(b.spent)} hint={trip.budget ? `de ${formatMoney(trip.budget)}` : undefined} />
        <Stat label="Media diaria" value={formatMoney(b.avgPerDay)} />
        <Stat label="Queda" value={b.remaining !== undefined ? formatMoney(b.remaining) : '—'} color={b.remaining !== undefined && b.remaining < 0 ? '#D65C5C' : undefined} />
      </section>
      {b.dailyBudget ? <ProgressBar value={(b.spentToday / b.dailyBudget) * 100} color={b.spentToday > b.dailyBudget ? '#D65C5C' : '#4F86B0'} className="mb-4" showOver /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-2 font-bold">Hoy</h2>
          {!todayItems.length ? <p className="text-sm text-muted">Nada en el itinerario para hoy.</p> : (
            <ul className="space-y-1">
              {todayItems.map((i) => {
                const Icon = i.kind === 'lodging' ? BedDouble : i.kind === 'transport' ? Plane : Ticket;
                return (
                  <li key={i.id} className="flex items-center gap-2 rounded-xl p-1.5">
                    <CheckCircle checked={!!i.done} onChange={() => setField('tripItems', i.id, { done: i.done ? 0 : 1 })} />
                    <Icon size={15} className="shrink-0 text-muted" />
                    <span className="min-w-0 flex-1"><span className={cn('block truncate text-sm font-semibold', i.done && 'text-muted line-through')}>{i.title}</span><span className="block truncate text-xs text-muted">{[i.time, i.location ?? i.address].filter(Boolean).join(' · ')}</span></span>
                  </li>
                );
              })}
            </ul>
          )}
          {nextTransport && <p className="mt-3 rounded-xl bg-surface-2 p-2.5 text-sm"><b>Próximo transporte:</b> {nextTransport.title} · {formatDate(nextTransport.date)} {nextTransport.time ?? ''}{nextTransport.reference ? ` · Ref. ${nextTransport.reference}` : ''}</p>}
        </section>
        <section className="card p-4">
          <h2 className="mb-2 font-bold">Gasto por categoría</h2>
          {!b.byCategory.length ? <p className="text-sm text-muted">Sin gastos todavía.</p> : (
            <ul className="space-y-2">
              {b.byCategory.map((c) => (
                <li key={c.category}>
                  <div className="flex justify-between text-sm"><span>{c.category}</span><span className="tabular">{formatMoney(c.amount)}{c.budget ? ` / ${formatMoney(c.budget)}` : ''}</span></div>
                  {c.budget ? <ProgressBar value={(c.amount / c.budget) * 100} height={5} color={c.amount > c.budget ? '#D65C5C' : '#4F86B0'} /> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
        {!active && (packing.length > 0 || todos.length > 0) && (
          <section className="card p-4 lg:col-span-2">
            <h2 className="mb-2 flex items-center gap-2 font-bold"><Luggage size={16} /> Preparación</h2>
            <p className="text-sm">Equipaje: <b>{packing.filter((i) => i.done).length}/{packing.length}</b> · Pendientes: <b>{todos.length}</b></p>
            <Link to={`/viajes/${trip.id}`} className="text-sm font-semibold text-accent-strong">Revisar en el viaje</Link>
          </section>
        )}
      </div>
    </Page>
  );
}
