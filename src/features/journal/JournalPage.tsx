import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, eachDayOfInterval, endOfMonth, format, parseISO, startOfMonth } from 'date-fns';
import { motion } from 'motion/react';
import { BookHeart, CalendarDays, Heart, Images, Plus, Flame, Smile } from 'lucide-react';
import { db } from '@/database/db';
import { createRecord } from '@/database/repositories/base';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge, Segmented, Select } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { BlobImage } from '@/components/ui/Media';
import { Menu } from '@/components/ui/Menu';
import { JOURNAL_TEMPLATES } from './templates';
import { MOOD_EMOJI } from '@/services/life/health';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, todayISO } from '@/utils/dates';
import { matches } from '@/utils/text';
import { cn } from '@/utils/cn';
import type { JournalEntry } from '@/types/v2';
/** Lista vacía estable (evita recalcular memos en cada render). */
const NONE: never[] = [];

export async function newJournalEntry(templateKey = 'free', extra: Partial<JournalEntry> = {}) {
  const t = JOURNAL_TEMPLATES.find((x) => x.key === templateKey);
  const custom = t ? undefined : await db.templates.get(templateKey);
  const rec = await createRecord('journal', {
    title: t?.title ?? (custom?.data.title as string | undefined),
    text: t?.text ?? (custom?.data.text as string | undefined) ?? '',
    date: todayISO(),
    time: new Date().toTimeString().slice(0, 5),
    template: templateKey,
    favorite: 0,
    ...extra,
  } as Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>, { log: false });
  return rec.id;
}

/** Días seguidos con alguna entrada, contando hacia atrás desde hoy (o ayer si hoy aún no hay). */
export function writingStreak(dates: Set<string>) {
  let d = todayISO();
  if (!dates.has(d)) d = format(addDays(parseISO(d), -1), 'yyyy-MM-dd');
  let n = 0;
  while (dates.has(d)) {
    n++;
    d = format(addDays(parseISO(d), -1), 'yyyy-MM-dd');
  }
  return n;
}

type View = 'timeline' | 'calendar' | 'onThisDay';

export default function JournalPage() {
  const meta = MODULE_BY_KEY.journal;
  const nav = useNavigate();
  const entries = useLiveQuery(() => db.journal.orderBy('date').reverse().toArray(), []);
  const customTemplates = useLiveQuery(() => db.templates.where('kind').equals('journal').toArray(), []) ?? [];
  const [view, setView] = useState<View>('timeline');
  const [q, setQ] = useState('');
  const [mood, setMood] = useState('');
  const [fav, setFav] = useState(false);
  const [tag, setTag] = useState('');
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const all = entries ?? NONE;
  const dates = useMemo(() => new Set(all.map((e) => e.date)), [all]);
  const tags = [...new Set(all.flatMap((e) => e.tags ?? []))];
  const visible = all.filter((e) => matches(q, e.title, e.text, e.location, ...(e.tags ?? [])) && (!mood || String(e.mood) === mood) && (!fav || e.favorite) && (!tag || e.tags?.includes(tag)));
  const create = async (k: string) => nav(`/diario/${await newJournalEntry(k)}`);
  const today = todayISO();
  const onThisDay = all.filter((e) => e.date.slice(5) === today.slice(5) && e.date.slice(0, 4) !== today.slice(0, 4));
  const moods = all.filter((e) => e.mood);

  return (
    <Page wide>
      <PageHeader title="Diario" subtitle="Tus días, con calma" icon={meta.icon} color={meta.color}
        actions={<Menu label="Nueva entrada" trigger={(open) => <Button variant="primary" icon={Plus} onClick={open}>Escribir</Button>} items={[...JOURNAL_TEMPLATES.map((t) => ({ label: t.label, onSelect: () => create(t.key) })), ...(customTemplates.length ? ['divider' as const, ...customTemplates.map((t) => ({ label: t.name, onSelect: () => create(t.id) }))] : [])]} />} />
      {!entries ? null : !all.length ? (
        <EmptyState icon={BookHeart} title="Tu diario empieza hoy" description="Escribe libremente o usa una plantilla: gratitud, resumen del día, reflexión semanal, diario de viaje…" color={meta.color} action={<Button variant="primary" icon={Plus} onClick={() => create('free')}>Primera entrada</Button>} />
      ) : (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat label="Días con entradas" value={dates.size} icon={CalendarDays} color={meta.color} />
            <Stat label="Racha de escritura" value={`${writingStreak(dates)} días`} icon={Flame} color="#D0834F" />
            <Stat label="Ánimo medio" value={moods.length ? `${MOOD_EMOJI[Math.round(moods.reduce((a, e) => a + (e.mood ?? 0), 0) / moods.length)]}` : '—'} hint={`${moods.length} registrados`} icon={Smile} color="#E5A94D" />
            <Stat label="Fotografías" value={all.reduce((a, e) => a + (e.photoIds?.length ?? 0), 0)} icon={Images} />
            <Stat label="Favoritas" value={all.filter((e) => e.favorite).length} icon={Heart} color="#D07A8C" />
          </section>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Segmented<View> value={view} onChange={setView} options={[{ value: 'timeline', label: 'Línea temporal' }, { value: 'calendar', label: 'Calendario' }, { value: 'onThisDay', label: `Tal día como hoy${onThisDay.length ? ` (${onThisDay.length})` : ''}` }]} />
          </div>
          {view === 'timeline' && (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                <SearchInput value={q} onChange={setQ} placeholder="Buscar en el diario…" className="min-w-[180px] flex-1" />
                <Select aria-label="Ánimo" value={mood} onChange={(e) => setMood(e.target.value)} placeholder="Cualquier ánimo" options={[1, 2, 3, 4, 5].map((m) => ({ value: String(m), label: `${MOOD_EMOJI[m]} ${m}` }))} className="h-10 w-auto text-sm" />
                {tags.length > 0 && <Select aria-label="Etiqueta" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Etiqueta" options={tags.map((t) => ({ value: t, label: t }))} className="h-10 w-auto text-sm" />}
                <Button size="sm" variant={fav ? 'soft' : 'ghost'} icon={Heart} className="h-10" onClick={() => setFav(!fav)}>Favoritas</Button>
              </div>
              <Timeline entries={visible} onOpen={(e) => nav(`/diario/${e.id}`)} />
            </>
          )}
          {view === 'calendar' && (
            <section className="card p-4">
              <div className="mb-3 flex items-center justify-between">
                <Button size="sm" variant="ghost" onClick={() => setMonth(startOfMonth(addDays(month, -1)))}>‹</Button>
                <span className="font-semibold">{capitalize(fmt(month, 'MMMM yyyy'))}</span>
                <Button size="sm" variant="ghost" onClick={() => setMonth(startOfMonth(addDays(endOfMonth(month), 1)))}>›</Button>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: (month.getDay() + 6) % 7 }, (_, i) => <span key={i} />)}
                {eachDayOfInterval({ start: month, end: endOfMonth(month) }).map((d) => {
                  const iso = format(d, 'yyyy-MM-dd');
                  const es = all.filter((e) => e.date === iso);
                  return (
                    <button key={iso} type="button" onClick={() => (es[0] ? nav(`/diario/${es[0].id}`) : iso <= today && newJournalEntry('free', { date: iso }).then((id) => nav(`/diario/${id}`)))} className={cn('flex aspect-square flex-col items-center justify-center rounded-xl text-sm', es.length ? 'font-bold' : 'text-muted', iso === today && 'ring-1 ring-accent', iso > today && 'opacity-40')} style={{ background: es.length ? `color-mix(in oklab, ${meta.color} 22%, transparent)` : undefined }}>
                      {format(d, 'd')}
                      {es[0]?.mood ? <span className="text-xs leading-none">{MOOD_EMOJI[es[0].mood]}</span> : null}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          {view === 'onThisDay' && (onThisDay.length ? <Timeline entries={onThisDay} onOpen={(e) => nav(`/diario/${e.id}`)} showYear /> : <p className="card p-6 text-center text-sm text-muted">Ningún año anterior tiene entradas en un día como hoy.</p>)}
        </>
      )}
    </Page>
  );
}

function Timeline({ entries, onOpen, showYear }: { entries: JournalEntry[]; onOpen: (e: JournalEntry) => void; showYear?: boolean }) {
  const months = [...new Set(entries.map((e) => e.date.slice(0, 7)))];
  if (!entries.length) return <p className="card p-6 text-center text-sm text-muted">Sin entradas con estos filtros.</p>;
  return (
    <div className="space-y-6">
      {months.map((m) => (
        <section key={m}>
          <h2 className="mb-2 px-1 font-serif text-lg text-ink-2">{capitalize(fmt(`${m}-01`, 'MMMM yyyy'))}</h2>
          <div className="relative space-y-3 border-l border-line pl-5">
            {entries.filter((e) => e.date.startsWith(m)).map((e) => (
              <motion.button layout key={e.id} type="button" onClick={() => onOpen(e)} className="card relative block w-full overflow-hidden p-4 text-left transition-shadow hover:shadow-soft">
                <span className="absolute top-5 -left-[27px] size-3 rounded-full border-2 border-bg bg-[#C27B8E]" />
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted">{capitalize(fmt(e.date, showYear ? "EEEE d 'de' MMMM yyyy" : "EEEE d"))}{e.time ? ` · ${e.time}` : ''}{e.location ? ` · ${e.location}` : ''}</p>
                    <h3 className="mt-0.5 font-serif text-lg font-semibold">{e.mood ? `${MOOD_EMOJI[e.mood]} ` : ''}{e.title || 'Sin título'}{e.favorite ? ' ♥' : ''}</h3>
                    <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-ink-2">{e.text}</p>
                    {!!e.tags?.length && <div className="mt-2 flex flex-wrap gap-1">{e.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div>}
                  </div>
                  {e.photoIds?.[0] && <BlobImage id={e.photoIds[0]} className="size-20 shrink-0 rounded-xl" />}
                </div>
              </motion.button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
