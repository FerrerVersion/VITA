import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { ChevronLeft, FolderHeart, Heart, Images, MapPin, Pencil, Plus, Trash2, Plane, Sparkles, Copy } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Lightbox } from '@/components/shared/Lightbox';
import { Chip, Segmented, Select } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { BlobImage } from '@/components/ui/Media';
import { Modal } from '@/components/ui/Modal';
import { Menu } from '@/components/ui/Menu';
import { ContactChips } from '@/components/shared/Pickers';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, duplicate, toggleFavorite } from '@/components/shared/actions';
import { albumDef, memoryDef } from './def';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, formatDate } from '@/utils/dates';
import { matches } from '@/utils/text';
import { cn } from '@/utils/cn';
import type { Memory } from '@/types/entities';

type Tab = 'timeline' | 'albums' | 'favorites';

export default function MemoriesPage() {
  const meta = MODULE_BY_KEY.memories;
  const memories = useLiveQuery(() => db.memories.orderBy('date').reverse().toArray(), []);
  const albums = useLiveQuery(() => db.albums.toArray(), []) ?? [];
  const [tab, setTab] = useState<Tab>('timeline');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [year, setYear] = useState('');
  const [album, setAlbum] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const id = params.get('open');
    if (id) {
      setViewing(id);
      params.delete('open');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const years = useMemo(() => [...new Set((memories ?? []).map((m) => m.date.slice(0, 4)))], [memories]);
  const categories = useMemo(() => [...new Set((memories ?? []).map((m) => m.category).filter(Boolean))] as string[], [memories]);
  const filtered = (memories ?? []).filter((m) => matches(q, m.title, m.description, m.location, m.category) && (!category || m.category === category) && (!year || m.date.startsWith(year)) && (tab !== 'favorites' || m.favorite) && (!album || m.albumId === album));

  // Recuerdos de años anteriores: mismo mes en años pasados.
  const now = new Date();
  const md = fmt(now, 'MM-dd');
  const onThisDay = (memories ?? []).filter((m) => m.date.slice(5) === md && m.date.slice(0, 4) !== String(now.getFullYear()));
  const thisMonthBefore = onThisDay.length ? onThisDay : (memories ?? []).filter((m) => m.date.slice(5, 7) === fmt(now, 'MM') && m.date.slice(0, 4) < String(now.getFullYear()));

  const grouped = useMemo(() => {
    const map = new Map<string, Memory[]>();
    for (const m of filtered) map.set(m.date.slice(0, 7), [...(map.get(m.date.slice(0, 7)) ?? []), m]);
    return [...map.entries()];
  }, [filtered]);

  return (
    <Page wide>
      <PageHeader
        title="Recuerdos"
        subtitle="Tu álbum personal de momentos"
        icon={meta.icon}
        color={meta.color}
        actions={
          <>
            <Button variant="secondary" icon={FolderHeart} onClick={() => openForm(albumDef)} className="hidden sm:inline-flex">Álbum</Button>
            <Button variant="primary" icon={Plus} onClick={() => openForm(memoryDef, album ? { albumId: album } : undefined)}>Recuerdo</Button>
          </>
        }
      />

      {memories?.length === 0 ? (
        <EmptyState icon={Images} color={meta.color} title="Empieza tu álbum" description="Guarda fotografías, lugares y personas de los momentos que quieres recordar." action={<Button variant="primary" icon={Plus} onClick={() => openForm(memoryDef)}>Nuevo recuerdo</Button>} />
      ) : (
        <>
          {thisMonthBefore.length > 0 && tab === 'timeline' && !q && (
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 overflow-hidden rounded-3xl p-5" style={{ background: 'linear-gradient(135deg, color-mix(in oklab, #C58C6E 25%, var(--surface)), color-mix(in oklab, #D07A8C 15%, var(--surface)))' }}>
              <p className="text-xs font-bold tracking-[0.18em] text-[#9B5F45] uppercase dark:text-[#E0A98F]">{onThisDay.length ? 'Tal día como hoy' : 'Este mes, en otros años'}</p>
              <div className="scrollbar-none mt-3 flex gap-3 overflow-x-auto">
                {thisMonthBefore.slice(0, 10).map((m) => (
                  <button key={m.id} type="button" onClick={() => setViewing(m.id)} className="w-40 shrink-0 text-left">
                    <BlobImage id={m.photoIds?.[0]} className="aspect-square rounded-2xl shadow-soft" />
                    <p className="mt-1.5 truncate text-sm font-semibold">{m.title}</p>
                    <p className="text-xs text-muted">Hace {now.getFullYear() - Number(m.date.slice(0, 4))} {now.getFullYear() - Number(m.date.slice(0, 4)) === 1 ? 'año' : 'años'}</p>
                  </button>
                ))}
              </div>
            </motion.section>
          )}

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Segmented<Tab> value={tab} onChange={(t) => (setTab(t), setAlbum(null))} options={[{ value: 'timeline', label: 'Línea temporal' }, { value: 'albums', label: 'Álbumes' }, { value: 'favorites', label: 'Favoritos' }]} />
            <SearchInput value={q} onChange={setQ} placeholder="Buscar recuerdos…" className="min-w-[160px] flex-1" />
            {years.length > 1 && <Select aria-label="Año" value={year} onChange={(e) => setYear(e.target.value)} placeholder="Todos los años" options={years.map((y) => ({ value: y, label: y }))} className="h-10 w-auto text-sm" />}
          </div>
          {categories.length > 0 && tab !== 'albums' && (
            <div className="scrollbar-none -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <Chip active={!category} onClick={() => setCategory('')}>Todas</Chip>
              {categories.map((c) => <Chip key={c} active={category === c} onClick={() => setCategory(category === c ? '' : c)}>{c}</Chip>)}
            </div>
          )}

          {tab === 'albums' && !album ? (
            albums.length === 0 ? (
              <EmptyState icon={FolderHeart} color={meta.color} title="Sin álbumes" description="Agrupa recuerdos en álbumes: un verano, una boda, un año…" action={<Button variant="primary" icon={Plus} onClick={() => openForm(albumDef)}>Crear álbum</Button>} />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {albums.map((a) => {
                  const own = (memories ?? []).filter((m) => m.albumId === a.id);
                  const cover = a.coverId ?? own.find((m) => m.photoIds?.length)?.photoIds?.[0];
                  return (
                    <motion.div key={a.id} layout whileHover={{ y: -3 }} className="group relative cursor-pointer" onClick={() => setAlbum(a.id)}>
                      <div className="relative aspect-square overflow-hidden rounded-2xl shadow-soft">
                        <BlobImage id={cover} className="size-full" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent" />
                        <div className="absolute right-3 bottom-3 left-3 text-white">
                          <p className="truncate font-bold">{a.name}</p>
                          <p className="text-xs opacity-85">{own.length} recuerdos</p>
                        </div>
                      </div>
                      <div className="absolute top-2 right-2 rounded-xl bg-black/30 backdrop-blur" onClick={(e) => e.stopPropagation()}>
                        <Menu className="text-white hover:bg-white/20 hover:text-white" items={[{ label: 'Editar álbum', icon: Pencil, onSelect: () => openForm(albumDef, a) }, 'divider', { label: 'Eliminar álbum', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('albums', [a.id]) }]} />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )
          ) : (
            <>
              {album && (
                <div className="mb-4 flex items-center gap-2">
                  <Button size="sm" variant="ghost" icon={ChevronLeft} onClick={() => setAlbum(null)}>Álbumes</Button>
                  <h2 className="text-lg font-bold">{albums.find((a) => a.id === album)?.name}</h2>
                </div>
              )}
              {filtered.length === 0 ? (
                <EmptyState compact icon={Images} color={meta.color} title={tab === 'favorites' ? 'Sin favoritos todavía' : 'Sin recuerdos aquí'} />
              ) : (
                <div className="relative space-y-8 sm:pl-6">
                  <div className="absolute top-2 bottom-2 left-1 hidden w-px bg-line sm:block" />
                  {grouped.map(([month, list]) => (
                    <section key={month} className="relative">
                      <span className="absolute top-1.5 -left-[22px] hidden size-3 rounded-full ring-4 ring-bg sm:block" style={{ background: meta.color }} />
                      <h3 className="mb-3 font-serif text-xl font-semibold">{capitalize(fmt(`${month}-01`, 'MMMM yyyy'))}</h3>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {list.map((m) => (
                          <MemoryTile key={m.id} m={m} onOpen={() => setViewing(m.id)} />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
      <MemoryView id={viewing} onClose={() => setViewing(null)} />
    </Page>
  );
}

function MemoryTile({ m, onOpen }: { m: Memory; onOpen: () => void }) {
  return (
    <motion.button type="button" layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ y: -3 }} onClick={onOpen} className="group relative aspect-[4/5] overflow-hidden rounded-2xl text-left shadow-soft">
      {m.photoIds?.[0] ? <BlobImage id={m.photoIds[0]} className="size-full transition-transform duration-500 group-hover:scale-105" /> : <div className="flex size-full items-center justify-center bg-gradient-to-br from-[#E8D2C5] to-[#D9C3D8] dark:from-[#3a2e29] dark:to-[#33293a]"><Images size={30} className="text-white/80" /></div>}
      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent" />
      {m.favorite ? <Heart size={16} className="absolute top-2.5 right-2.5 fill-white text-white" /> : null}
      {(m.photoIds?.length ?? 0) > 1 && <span className="absolute top-2.5 left-2.5 rounded-full bg-black/40 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur">{m.photoIds!.length}</span>}
      <div className="absolute right-3 bottom-3 left-3 text-white">
        <p className="line-clamp-2 font-serif text-[17px] leading-tight font-semibold">{m.title}</p>
        <p className="mt-0.5 truncate text-[11.5px] opacity-85">
          {fmt(m.date, 'd MMM yyyy')}
          {m.location ? ` · ${m.location}` : ''}
        </p>
      </div>
    </motion.button>
  );
}

function MemoryView({ id, onClose }: { id: string | null; onClose: () => void }) {
  const m = useLiveQuery(async () => (id ? ((await db.memories.get(id)) ?? null) : null), [id]);
  const trip = useLiveQuery(async () => (m?.tripId ? db.trips.get(m.tripId) : undefined), [m?.tripId]);
  const plan = useLiveQuery(async () => (m?.planId ? db.plans.get(m.planId) : undefined), [m?.planId]);
  const album = useLiveQuery(async () => (m?.albumId ? db.albums.get(m.albumId) : undefined), [m?.albumId]);
  const [lightbox, setLightbox] = useState<number | null>(null);
  return (
    <>
      <Modal open={!!id && !!m} onClose={onClose} size="xl" title={m?.title}>
        {m && (
          <div className="space-y-4">
            {!!m.photoIds?.length && (
              <div className={cn('grid gap-2', m.photoIds.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3')}>
                {m.photoIds.map((p, i) => (
                  <button key={p} type="button" onClick={() => setLightbox(i)} className={cn('overflow-hidden rounded-xl', m.photoIds!.length === 1 ? 'aspect-video' : 'aspect-square', i === 0 && m.photoIds!.length > 2 && 'col-span-2 row-span-2 aspect-auto')}>
                    <BlobImage id={p} className="size-full transition-transform hover:scale-105" variant={m.photoIds!.length === 1 ? 'full' : 'thumb'} />
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
              <span>{capitalize(formatDate(m.date, 'long'))}</span>
              {m.location && <span className="flex items-center gap-1"><MapPin size={14} /> {m.location}</span>}
              {m.category && <span>{m.category}</span>}
              {album && <span className="flex items-center gap-1"><FolderHeart size={14} /> {album.name}</span>}
            </div>
            {m.description && <p className="font-serif text-lg leading-relaxed whitespace-pre-wrap">{m.description}</p>}
            <ContactChips ids={m.contactIds} size={32} />
            {(trip || plan) && (
              <div className="flex flex-wrap gap-2">
                {trip && <Link to={`/viajes/${trip.id}`} onClick={onClose} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold"><Plane size={14} /> {trip.name}</Link>}
                {plan && <Link to={`/planes?open=${plan.id}`} onClick={onClose} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold"><Sparkles size={14} /> {plan.title}</Link>}
              </div>
            )}
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button variant="primary" icon={Pencil} onClick={() => openForm(memoryDef, m)}>Editar</Button>
              <Button variant="secondary" icon={Heart} onClick={() => toggleFavorite('memories', m.id, m.favorite)}>{m.favorite ? 'Quitar favorito' : 'Favorito'}</Button>
              <Button variant="secondary" icon={Copy} onClick={() => duplicate('memories', m.id)}>Duplicar</Button>
              <Button variant="ghost" icon={Trash2} className="text-danger" onClick={() => deleteWithUndo('memories', [m.id], { onDone: onClose })}>Eliminar</Button>
            </div>
          </div>
        )}
      </Modal>
      <Lightbox photos={m?.photoIds ?? []} index={lightbox} onChange={setLightbox} />
    </>
  );
}

