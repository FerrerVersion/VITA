import { addDays, format, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { occurrencesBetween } from './recurrence';
import { nextAnnual, yearsAt } from '@/utils/dates';
import { optionLabel, VEHICLE_RECORD_KINDS, PET_LOG_KINDS } from '@/constants/options';
import { forecastEvents } from './finance2/forecast';
import { formatMoney } from '@/utils/money';

export type CalendarItemType =
  | 'event' | 'task' | 'birthday' | 'anniversary' | 'date' | 'plan' | 'trip' | 'vehicle' | 'pet' | 'maintenance' | 'document' | 'goal'
  | 'payment' | 'project' | 'workout' | 'tripActivity';

export interface CalendarItem {
  key: string;
  sourceId: string;
  type: CalendarItemType;
  title: string;
  date: string;
  endDate?: string;
  time?: string;
  endTime?: string;
  allDay: boolean;
  color: string;
  link: string;
  done?: boolean;
  location?: string;
  subtitle?: string;
}

export const CALENDAR_TYPES: { type: CalendarItemType; label: string; color: string }[] = [
  { type: 'event', label: 'Eventos', color: '#8298C5' },
  { type: 'task', label: 'Tareas', color: '#4F7063' },
  { type: 'birthday', label: 'Cumpleaños', color: '#D07A8C' },
  { type: 'anniversary', label: 'Aniversarios', color: '#C58C6E' },
  { type: 'date', label: 'Fechas', color: '#B488B8' },
  { type: 'plan', label: 'Planes', color: '#9A86C5' },
  { type: 'trip', label: 'Viajes', color: '#5F95B5' },
  { type: 'vehicle', label: 'Vehículos', color: '#6B7FA8' },
  { type: 'pet', label: 'Mascotas', color: '#B5895F' },
  { type: 'maintenance', label: 'Mantenimiento', color: '#7D8A99' },
  { type: 'document', label: 'Documentos', color: '#8C8C7A' },
  { type: 'goal', label: 'Objetivos', color: '#D08A5C' },
  { type: 'payment', label: 'Pagos y cobros', color: '#C9A15A' },
  { type: 'project', label: 'Proyectos', color: '#5F7FB5' },
  { type: 'workout', label: 'Entrenamientos', color: '#D0834F' },
  { type: 'tripActivity', label: 'Actividades de viaje', color: '#4F86B0' },
];
export const TYPE_COLOR = Object.fromEntries(CALENDAR_TYPES.map((t) => [t.type, t.color])) as Record<CalendarItemType, string>;

const between = (d: string | undefined, from: string, to: string) => !!d && d >= from && d <= to;

/** Fechas anuales que caen dentro del rango (pueden ser varios años si el rango es largo). */
function annualIn(iso: string, from: string, to: string): string[] {
  const out: string[] = [];
  const startYear = Number(from.slice(0, 4));
  const endYear = Number(to.slice(0, 4));
  for (let y = startYear; y <= endYear; y++) {
    const d = `${y}${iso.slice(4)}`;
    if (d >= from && d <= to && d >= iso) out.push(d);
  }
  return out;
}

/**
 * Agrega en una sola vista todos los elementos con fecha de VITA.
 * No se copian registros: el calendario se calcula a partir de cada módulo.
 */
export async function getCalendarItems(from: string, to: string): Promise<CalendarItem[]> {
  const items: CalendarItem[] = [];
  const [events, tasks, dates, contacts, plans, trips, vRecords, vehicles, petLogs, pets, maint, docs, goals] = await Promise.all([
    db.events.toArray(),
    db.tasks.where('dueDate').between(from, to, true, true).toArray(),
    db.importantDates.toArray(),
    db.contacts.filter((c) => !!c.birthday).toArray(),
    db.plans.where('date').between(from, to, true, true).toArray(),
    db.trips.toArray(),
    db.vehicleRecords.where('nextDate').between(from, to, true, true).toArray(),
    db.vehicles.toArray(),
    db.petLogs.toArray(),
    db.pets.toArray(),
    db.maintenance.where('nextDate').between(from, to, true, true).toArray(),
    db.documents.where('expiryDate').between(from, to, true, true).toArray(),
    db.goals.where('deadline').between(from, to, true, true).toArray(),
  ]);

  for (const e of events) {
    const duration = e.endDate && e.endDate > e.startDate ? (parseISO(e.endDate).getTime() - parseISO(e.startDate).getTime()) / 86400000 : 0;
    const searchFrom = format(addDays(parseISO(from), -Math.ceil(duration)), 'yyyy-MM-dd');
    for (const d of occurrencesBetween(e.startDate, e.recurrence, searchFrom, to, e.exceptions)) {
      const end = duration ? format(addDays(parseISO(d), duration), 'yyyy-MM-dd') : undefined;
      if (d < from && (!end || end < from)) continue;
      items.push({
        key: `event:${e.id}:${d}`, sourceId: e.id, type: 'event', title: e.title, date: d, endDate: end,
        time: e.allDay ? undefined : e.startTime, endTime: e.allDay ? undefined : e.endTime, allDay: !!e.allDay || !e.startTime,
        color: e.color || TYPE_COLOR.event, link: `/calendario?evento=${e.id}`, location: e.location,
      });
    }
  }
  for (const t of tasks) {
    if (t.status === 'archived') continue;
    items.push({
      key: `task:${t.id}`, sourceId: t.id, type: 'task', title: t.title, date: t.dueDate!, time: t.dueTime, allDay: !t.dueTime,
      color: TYPE_COLOR.task, link: `/tareas?open=${t.id}`, done: t.status === 'completed',
    });
  }
  for (const d of dates) {
    const occ = d.yearly ? annualIn(d.date, from, to) : between(d.date, from, to) ? [d.date] : [];
    const type: CalendarItemType = d.category === 'birthday' ? 'birthday' : d.category === 'anniversary' ? 'anniversary' : 'date';
    for (const o of occ) {
      const years = yearsAt(d.date, parseISO(o));
      items.push({
        key: `date:${d.id}:${o}`, sourceId: d.id, type, title: d.title, date: o, allDay: true, color: TYPE_COLOR[type],
        link: `/fechas?open=${d.id}`, subtitle: d.yearly && years > 0 ? `${years} años` : undefined,
      });
    }
  }
  for (const c of contacts) {
    for (const o of annualIn(c.birthday!, from, to)) {
      items.push({
        key: `bday:${c.id}:${o}`, sourceId: c.id, type: 'birthday', title: `Cumpleaños de ${c.name}`, date: o, allDay: true,
        color: TYPE_COLOR.birthday, link: `/personas?open=${c.id}`, subtitle: `${yearsAt(c.birthday!, parseISO(o))} años`,
      });
    }
  }
  for (const p of plans) {
    if (p.status === 'cancelled') continue;
    items.push({
      key: `plan:${p.id}`, sourceId: p.id, type: 'plan', title: p.title, date: p.date!, time: p.time, allDay: !p.time,
      color: TYPE_COLOR.plan, link: `/planes?open=${p.id}`, done: p.status === 'done', location: p.location,
    });
  }
  for (const t of trips) {
    if (!t.startDate || t.status === 'cancelled') continue;
    const end = t.endDate ?? t.startDate;
    if (end < from || t.startDate > to) continue;
    items.push({
      key: `trip:${t.id}`, sourceId: t.id, type: 'trip', title: t.name, date: t.startDate, endDate: end, allDay: true,
      color: TYPE_COLOR.trip, link: `/viajes/${t.id}`, location: t.destination,
    });
  }
  const vName = new Map(vehicles.map((v) => [v.id, `${v.brand} ${v.model}`]));
  for (const r of vRecords) {
    items.push({
      key: `veh:${r.id}`, sourceId: r.id, type: 'vehicle', title: `${optionLabel(VEHICLE_RECORD_KINDS, r.kind)}${r.title ? ` · ${r.title}` : ''}`,
      date: r.nextDate!, allDay: true, color: TYPE_COLOR.vehicle, link: `/vehiculos/${r.vehicleId}`, subtitle: vName.get(r.vehicleId),
    });
  }
  const pName = new Map(pets.map((p) => [p.id, p.name]));
  for (const l of petLogs) {
    const when = l.nextDate && between(l.nextDate, from, to) ? l.nextDate : l.kind === 'vet' && between(l.date, from, to) && l.date >= format(new Date(), 'yyyy-MM-dd') ? l.date : null;
    if (!when) continue;
    items.push({
      key: `pet:${l.id}:${when}`, sourceId: l.id, type: 'pet', title: `${optionLabel(PET_LOG_KINDS, l.kind)}${l.title ? ` · ${l.title}` : ''}`,
      date: when, time: l.time, allDay: !l.time, color: TYPE_COLOR.pet, link: `/mascotas/${l.petId}`, subtitle: pName.get(l.petId),
    });
  }
  for (const m of maint) {
    items.push({ key: `maint:${m.id}`, sourceId: m.id, type: 'maintenance', title: m.title, date: m.nextDate!, allDay: true, color: TYPE_COLOR.maintenance, link: `/mantenimiento?open=${m.id}` });
  }
  for (const d of docs) {
    items.push({ key: `doc:${d.id}`, sourceId: d.id, type: 'document', title: `Caduca: ${d.name}`, date: d.expiryDate!, allDay: true, color: TYPE_COLOR.document, link: `/documentos?open=${d.id}` });
  }
  for (const g of goals) {
    if (g.status !== 'active' && g.status !== 'paused') continue;
    items.push({ key: `goal:${g.id}`, sourceId: g.id, type: 'goal', title: `Objetivo: ${g.title}`, date: g.deadline!, allDay: true, color: TYPE_COLOR.goal, link: `/objetivos/${g.id}` });
  }
  // VITA 2.0: pagos previstos, proyectos, entrenamientos y actividades de viaje.
  const [payments, phases, projects, sessions, tripItems] = await Promise.all([
    forecastEvents(from, to).catch(() => []),
    db.projectPhases.toArray(),
    db.projects.toArray(),
    db.workoutSessions.where('date').between(from, to, true, true).toArray(),
    db.tripItems.where('date').between(from, to, true, true).filter((i) => i.kind === 'activity' || i.kind === 'transport' || i.kind === 'lodging').toArray(),
  ]);
  for (const e of payments) {
    if (e.source === 'budget') continue;
    items.push({ key: `pay:${e.key}`, sourceId: e.key, type: 'payment', title: e.title, date: e.date, allDay: true, color: TYPE_COLOR.payment, link: e.link ?? '/economia/calendario', subtitle: `${formatMoney(e.amount, undefined, { sign: true })} · previsto` });
  }
  const projName = new Map(projects.map((p) => [p.id, p]));
  for (const ph of phases) {
    const pr = projName.get(ph.projectId);
    if (!pr || pr.status === 'archived' || pr.status === 'cancelled') continue;
    if (ph.dueDate && between(ph.dueDate, from, to)) items.push({ key: `phase:${ph.id}`, sourceId: ph.id, type: 'project', title: `${ph.kind === 'milestone' ? 'Hito' : 'Fase'}: ${ph.title}`, date: ph.dueDate, allDay: true, color: pr.color ?? TYPE_COLOR.project, link: `/proyectos/${pr.id}`, subtitle: pr.name, done: !!ph.done });
  }
  for (const pr of projects) {
    if (pr.deadline && between(pr.deadline, from, to) && pr.status !== 'archived' && pr.status !== 'cancelled') items.push({ key: `proj:${pr.id}`, sourceId: pr.id, type: 'project', title: `Fecha límite: ${pr.name}`, date: pr.deadline, allDay: true, color: pr.color ?? TYPE_COLOR.project, link: `/proyectos/${pr.id}`, done: pr.status === 'completed' });
  }
  for (const s of sessions) items.push({ key: `wo:${s.id}`, sourceId: s.id, type: 'workout', title: s.name, date: s.date, time: s.startedAt.slice(11, 16), allDay: false, color: TYPE_COLOR.workout, link: `/entrenamiento/sesion/${s.id}`, done: s.status === 'finished' });
  const tripName = new Map(trips.map((t) => [t.id, t.name]));
  for (const i of tripItems) items.push({ key: `ti:${i.id}`, sourceId: i.id, type: 'tripActivity', title: i.title, date: i.date!, time: i.time, allDay: !i.time, color: TYPE_COLOR.tripActivity, link: `/viajes/${i.tripId}`, subtitle: tripName.get(i.tripId), done: !!i.done, location: i.location });
  return items.sort((a, b) => (a.date + (a.time ?? '00:00')).localeCompare(b.date + (b.time ?? '00:00')));
}

/** Próximo cumpleaños/fecha anual con días restantes (para inicio y notificaciones). */
export function upcomingAnnual(iso: string) {
  const next = nextAnnual(iso);
  return { next, iso: format(next, 'yyyy-MM-dd'), years: yearsAt(iso, next) };
}
