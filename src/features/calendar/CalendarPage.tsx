import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import {
  addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek, subDays, subMonths, subWeeks,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Copy, MapPin, Pencil, Plus, Repeat, Trash2, CalendarX } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Chip, Segmented } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, duplicate } from '@/components/shared/actions';
import { ContactChips } from '@/components/shared/Pickers';
import { eventDef } from './def';
import { CALENDAR_TYPES, getCalendarItems, type CalendarItem, type CalendarItemType } from '@/services/calendar';
import { describeRecurrence } from '@/services/recurrence';
import { usePrefs } from '@/hooks/usePrefs';
import { capitalize, fmt, formatDate, formatTime, toISODate } from '@/utils/dates';
import { matches } from '@/utils/text';
import { updateRecord } from '@/database/repositories/base';
import { MODULE_BY_KEY } from '@/constants/modules';
import { cn } from '@/utils/cn';

type View = 'day' | 'week' | 'month' | 'agenda';

export default function CalendarPage() {
  const meta = MODULE_BY_KEY.calendar;
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const storedView = usePrefs((s) => s.views.calendar) as View | undefined;
  const setPrefView = usePrefs((s) => s.setView);
  const [view, setViewState] = useState<View>(storedView ?? 'month');
  const setView = (v: View) => (setViewState(v), setPrefView('calendar', v));
  const [cursor, setCursor] = useState(new Date());
  const [hidden, setHidden] = useState<CalendarItemType[]>([]);
  const [q, setQ] = useState('');
  const [preview, setPreview] = useState<CalendarItem | null>(null);
  const [selectedDay, setSelectedDay] = useState<string>(toISODate(new Date()));

  const range = useMemo(() => {
    if (view === 'day') return { from: cursor, to: cursor };
    if (view === 'week') return { from: startOfWeek(cursor, { weekStartsOn }), to: endOfWeek(cursor, { weekStartsOn }) };
    if (view === 'agenda') return { from: cursor, to: addDays(cursor, 60) };
    return { from: startOfWeek(startOfMonth(cursor), { weekStartsOn }), to: endOfWeek(endOfMonth(cursor), { weekStartsOn }) };
  }, [view, cursor, weekStartsOn]);

  const from = toISODate(range.from);
  const to = toISODate(range.to);
  const raw = useLiveQuery(() => getCalendarItems(from, to), [from, to]);
  const items = useMemo(() => raw?.filter((i) => !hidden.includes(i.type) && matches(q, i.title, i.location, i.subtitle)), [raw, hidden, q]);

  // Abre un evento concreto (?evento=id) desde el buscador o el inicio.
  useEffect(() => {
    const eid = params.get('evento');
    if (!eid) return;
    db.events.get(eid).then((e) => {
      if (e) {
        setCursor(parseISO(e.startDate));
        setSelectedDay(e.startDate);
        setPreview({ key: `event:${e.id}:${e.startDate}`, sourceId: e.id, type: 'event', title: e.title, date: e.startDate, allDay: !!e.allDay, color: e.color ?? '#8298C5', link: '', time: e.startTime });
      }
      params.delete('evento');
      setParams(params, { replace: true });
    });
  }, [params, setParams]);

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const it of items ?? []) {
      const end = it.endDate && it.endDate > it.date ? it.endDate : it.date;
      for (const d of eachDayOfInterval({ start: parseISO(it.date), end: parseISO(end) })) {
        const k = toISODate(d);
        if (k < from || k > to) continue;
        map.set(k, [...(map.get(k) ?? []), it]);
      }
    }
    return map;
  }, [items, from, to]);

  const move = (dir: 1 | -1) => {
    const f = { day: dir > 0 ? addDays : subDays, week: dir > 0 ? addWeeks : subWeeks, month: dir > 0 ? addMonths : subMonths, agenda: dir > 0 ? addMonths : subMonths }[view];
    setCursor((c) => f(c, 1));
  };

  const title =
    view === 'day' ? capitalize(fmt(cursor, "EEEE d 'de' MMMM")) : view === 'week' ? `${fmt(range.from, 'd MMM')} – ${fmt(range.to, 'd MMM yyyy')}` : view === 'agenda' ? `Desde ${fmt(cursor, "d 'de' MMMM")}` : capitalize(fmt(cursor, 'MMMM yyyy'));

  const openItem = (it: CalendarItem) => (it.type === 'event' ? setPreview(it) : nav(it.link));
  const newEvent = (date?: string) => openForm(eventDef, { startDate: date ?? selectedDay });
  const weekdays = eachDayOfInterval({ start: startOfWeek(new Date(), { weekStartsOn }), end: endOfWeek(new Date(), { weekStartsOn }) });

  return (
    <Page wide>
      <PageHeader title="Calendario" subtitle="Eventos y todo lo que tiene fecha en VITA" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => newEvent()}>Evento</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Anterior" onClick={() => move(-1)} />
          <IconButton icon={ChevronRight} label="Siguiente" onClick={() => move(1)} />
          <Button size="sm" variant="secondary" onClick={() => (setCursor(new Date()), setSelectedDay(toISODate(new Date())))}>
            Hoy
          </Button>
        </div>
        <h2 className="min-w-0 flex-1 truncate text-lg font-bold tracking-tight">{title}</h2>
        <Segmented<View> value={view} onChange={setView} options={[{ value: 'day', label: 'Día' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'agenda', label: 'Agenda' }]} />
      </div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar en el calendario…" className="sm:w-64" />
        <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {CALENDAR_TYPES.map((t) => (
            <Chip key={t.type} color={t.color} active={!hidden.includes(t.type)} onClick={() => setHidden((h) => (h.includes(t.type) ? h.filter((x) => x !== t.type) : [...h, t.type]))} className={cn(hidden.includes(t.type) && 'opacity-50')}>
              {t.label}
            </Chip>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={view + from} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {view === 'month' && (
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
              <div className="card overflow-hidden">
                <div className="grid grid-cols-7 border-b border-line">
                  {weekdays.map((d) => (
                    <div key={d.toISOString()} className="py-2 text-center text-[11px] font-bold tracking-wider text-muted uppercase">
                      {fmt(d, 'EEEEEE')}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {eachDayOfInterval({ start: range.from, end: range.to }).map((d) => {
                    const k = toISODate(d);
                    const list = byDay.get(k) ?? [];
                    const sel = k === selectedDay;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSelectedDay(k)}
                        onDoubleClick={() => newEvent(k)}
                        className={cn('relative flex min-h-[64px] flex-col items-stretch border-r border-b border-line p-1 text-left transition-colors last:border-r-0 sm:min-h-[104px] sm:p-1.5 [&:nth-child(7n)]:border-r-0', !isSameMonth(d, cursor) && 'bg-surface-2/50 text-muted', sel && 'bg-accent-soft')}
                      >
                        <span className={cn('mb-1 flex size-7 items-center justify-center self-center rounded-full text-[13px] font-semibold sm:self-start', isToday(d) && 'bg-accent text-white')}>{fmt(d, 'd')}</span>
                        <span className="hidden flex-col gap-0.5 sm:flex">
                          {list.slice(0, 3).map((it) => (
                            <span key={it.key} className={cn('truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold', it.done && 'line-through opacity-60')} style={{ background: `color-mix(in oklab, ${it.color} 18%, transparent)`, color: `color-mix(in oklab, ${it.color} 75%, var(--text))` }}>
                              {it.time ? `${it.time} ` : ''}
                              {it.title}
                            </span>
                          ))}
                          {list.length > 3 && <span className="px-1 text-[11px] font-semibold text-muted">+{list.length - 3} más</span>}
                        </span>
                        <span className="flex flex-wrap justify-center gap-0.5 sm:hidden">
                          {list.slice(0, 4).map((it) => (
                            <span key={it.key} className="size-1.5 rounded-full" style={{ background: it.color }} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <DayPanel date={selectedDay} items={byDay.get(selectedDay) ?? []} onOpen={openItem} onNew={() => newEvent(selectedDay)} />
            </div>
          )}

          {view === 'week' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
              {eachDayOfInterval({ start: range.from, end: range.to }).map((d) => {
                const k = toISODate(d);
                const list = byDay.get(k) ?? [];
                return (
                  <div key={k} className={cn('card flex min-h-[120px] flex-col p-2.5 sm:min-h-[360px]', isToday(d) && 'ring-2 ring-accent')}>
                    <button type="button" onClick={() => (setCursor(d), setView('day'))} className="mb-2 flex items-baseline gap-1.5 text-left">
                      <span className="text-xs font-bold text-muted uppercase">{fmt(d, 'EEE')}</span>
                      <span className={cn('text-lg font-bold', isToday(d) && 'text-accent-ink')}>{fmt(d, 'd')}</span>
                    </button>
                    <div className="flex flex-1 flex-col gap-1">
                      {list.map((it) => (
                        <ItemChip key={it.key} item={it} onClick={() => openItem(it)} />
                      ))}
                    </div>
                    <button type="button" onClick={() => newEvent(k)} className="mt-2 flex items-center justify-center rounded-lg py-1 text-muted opacity-60 hover:bg-surface-2 hover:opacity-100" aria-label={`Nuevo evento el ${fmt(d, 'd MMMM')}`}>
                      <Plus size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {view === 'day' && <DayTimeline date={from} items={byDay.get(from) ?? []} onOpen={openItem} onNew={() => newEvent(from)} />}

          {view === 'agenda' && (
            <div className="space-y-5">
              {[...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).length === 0 ? (
                <EmptyState icon={CalendarDays} color={meta.color} title="Nada en los próximos 60 días" description="Crea eventos o añade fechas a tareas, planes y viajes." action={<Button variant="primary" icon={Plus} onClick={() => newEvent()}>Nuevo evento</Button>} />
              ) : (
                [...byDay.entries()]
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([day, list]) => (
                    <section key={day} className="grid gap-2 sm:grid-cols-[140px_1fr]">
                      <div className="sm:pt-2">
                        <p className={cn('text-sm font-bold', day === toISODate(new Date()) && 'text-accent-ink')}>{formatDate(day, 'relative')}</p>
                        <p className="text-xs text-muted">{fmt(day, "d 'de' MMMM")}</p>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {list.map((it) => (
                          <ItemCard key={it.key} item={it} onClick={() => openItem(it)} />
                        ))}
                      </div>
                    </section>
                  ))
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <EventPreview item={preview} onClose={() => setPreview(null)} />
    </Page>
  );
}

function ItemChip({ item, onClick }: { item: CalendarItem; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn('rounded-lg px-2 py-1 text-left text-[12px] font-semibold', item.done && 'line-through opacity-60')} style={{ background: `color-mix(in oklab, ${item.color} 16%, transparent)`, color: `color-mix(in oklab, ${item.color} 75%, var(--text))` }}>
      {item.time && <span className="block text-[10.5px] opacity-80">{formatTime(item.time)}</span>}
      <span className="line-clamp-2">{item.title}</span>
    </button>
  );
}

function ItemCard({ item, onClick }: { item: CalendarItem; onClick: () => void }) {
  const typeLabel = CALENDAR_TYPES.find((t) => t.type === item.type)?.label;
  return (
    <motion.button layout whileTap={{ scale: 0.99 }} type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong">
      <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: item.color }} />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-[15px] font-semibold', item.done && 'text-muted line-through')}>{item.title}</span>
        <span className="block truncate text-xs text-muted">
          {item.allDay ? 'Todo el día' : `${formatTime(item.time)}${item.endTime ? ` – ${formatTime(item.endTime)}` : ''}`}
          {item.endDate && item.endDate !== item.date ? ` · hasta ${formatDate(item.endDate)}` : ''}
          {item.location ? ` · ${item.location}` : ''}
          {item.subtitle ? ` · ${item.subtitle}` : ''}
        </span>
      </span>
      <span className="hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold sm:block" style={{ background: `color-mix(in oklab, ${item.color} 14%, transparent)`, color: item.color }}>
        {typeLabel}
      </span>
    </motion.button>
  );
}

function DayPanel({ date, items, onOpen, onNew }: { date: string; items: CalendarItem[]; onOpen: (i: CalendarItem) => void; onNew: () => void }) {
  return (
    <aside className="card h-fit p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-muted uppercase">{formatDate(date, 'relative')}</p>
          <p className="text-lg font-bold">{capitalize(fmt(date, "EEEE d 'de' MMMM"))}</p>
        </div>
        <IconButton icon={Plus} label="Nuevo evento este día" variant="soft" onClick={onNew} />
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Nada programado.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {items.map((it) => (
            <ItemCard key={it.key} item={it} onClick={() => onOpen(it)} />
          ))}
        </div>
      )}
    </aside>
  );
}

function DayTimeline({ date, items, onOpen, onNew }: { date: string; items: CalendarItem[]; onOpen: (i: CalendarItem) => void; onNew: () => void }) {
  const allDay = items.filter((i) => i.allDay || !i.time);
  const timed = items.filter((i) => !i.allDay && i.time);
  const hours = Array.from({ length: 18 }, (_, i) => i + 6);
  const now = new Date();
  const isToday = date === toISODate(now);
  return (
    <div className="card overflow-hidden">
      {allDay.length > 0 && (
        <div className="flex flex-col gap-1.5 border-b border-line p-3">
          <p className="text-xs font-bold text-muted uppercase">Todo el día</p>
          {allDay.map((it) => (
            <ItemCard key={it.key} item={it} onClick={() => onOpen(it)} />
          ))}
        </div>
      )}
      <div className="relative">
        {hours.map((h) => {
          const list = timed.filter((i) => Number(i.time!.slice(0, 2)) === h || (h === 6 && Number(i.time!.slice(0, 2)) < 6));
          return (
            <div key={h} className="flex min-h-[52px] border-b border-line last:border-0">
              <span className="w-14 shrink-0 pt-1.5 pr-2 text-right text-[11px] font-semibold text-muted tabular">{String(h).padStart(2, '0')}:00</span>
              <div className="flex flex-1 flex-col gap-1 border-l border-line p-1.5">
                {list.map((it) => (
                  <ItemCard key={it.key} item={it} onClick={() => onOpen(it)} />
                ))}
              </div>
            </div>
          );
        })}
        {isToday && now.getHours() >= 6 && (
          <div className="pointer-events-none absolute right-0 left-12 flex items-center" style={{ top: `${(now.getHours() - 6 + now.getMinutes() / 60) * 52}px` }}>
            <span className="size-2.5 rounded-full bg-danger" />
            <span className="h-0.5 flex-1 bg-danger" />
          </div>
        )}
      </div>
      {items.length === 0 && (
        <div className="border-t border-line p-4 text-center">
          <Button variant="soft" icon={Plus} onClick={onNew}>
            Añadir evento este día
          </Button>
        </div>
      )}
    </div>
  );
}

/** Detalle de un evento con acciones (incluye eliminar solo una ocurrencia). */
function EventPreview({ item, onClose }: { item: CalendarItem | null; onClose: () => void }) {
  const ev = useLiveQuery(async () => (item ? ((await db.events.get(item.sourceId)) ?? null) : null), [item?.sourceId]);
  return (
    <Modal open={!!item && !!ev} onClose={onClose} title={ev?.title} size="md">
      {ev && item && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ background: ev.color ?? '#8298C5' }} />
            <span className="text-sm font-semibold text-ink-2">{ev.category ?? 'Evento'}</span>
          </div>
          <div className="space-y-2 text-[15px]">
            <p className="flex items-center gap-2.5">
              <CalendarDays size={17} className="text-muted" />
              {capitalize(formatDate(item.date, 'long'))}
              {ev.endDate && ev.endDate !== ev.startDate && ` → ${formatDate(item.endDate ?? ev.endDate)}`}
            </p>
            {!ev.allDay && ev.startTime && (
              <p className="flex items-center gap-2.5">
                <Clock size={17} className="text-muted" />
                {formatTime(ev.startTime)}
                {ev.endTime && ` – ${formatTime(ev.endTime)}`}
              </p>
            )}
            {ev.location && (
              <p className="flex items-center gap-2.5">
                <MapPin size={17} className="text-muted" />
                {ev.location}
              </p>
            )}
            {ev.recurrence && (
              <p className="flex items-center gap-2.5">
                <Repeat size={17} className="text-muted" />
                {describeRecurrence(ev.recurrence)}
              </p>
            )}
          </div>
          {ev.participantIds?.length ? <ContactChips ids={ev.participantIds} size={30} /> : null}
          {ev.description && <p className="text-sm whitespace-pre-wrap text-ink-2">{ev.description}</p>}
          {ev.notes && <p className="rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">{ev.notes}</p>}
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <Button variant="primary" icon={Pencil} onClick={() => (onClose(), openForm(eventDef, ev))}>
              Editar
            </Button>
            <Button variant="secondary" icon={Copy} onClick={() => (onClose(), duplicate('events', ev.id))}>
              Duplicar
            </Button>
            {ev.recurrence && (
              <Button variant="secondary" icon={CalendarX} onClick={async () => { await updateRecord('events', ev.id, { exceptions: [...(ev.exceptions ?? []), item.date] }); onClose(); }}>
                Quitar solo este día
              </Button>
            )}
            <Button variant="ghost" icon={Trash2} className="text-danger" onClick={() => deleteWithUndo('events', [ev.id], { onDone: onClose, label: ev.recurrence ? 'toda la serie de eventos' : undefined })}>
              Eliminar
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
