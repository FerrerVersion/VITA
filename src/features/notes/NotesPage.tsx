import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { Archive, ArchiveRestore, Check, Copy, Download, LayoutGrid, List, Pin, PinOff, Plus, StickyNote, Trash2, Lightbulb, AlarmClock, ListChecks, Type } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Chip, Segmented, Select } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { Modal } from '@/components/ui/Modal';
import { Menu, useContextMenu, type MenuEntry } from '@/components/ui/Menu';
import { BlobImage } from '@/components/ui/Media';
import { ChecklistEditor, ColorPicker, PhotoPicker, TagsInput, CategorySelect } from '@/components/shared/Pickers';
import { deleteWithUndo, duplicate, setField } from '@/components/shared/actions';
import { createRecord, removeRecords, updateRecord } from '@/database/repositories/base';
import { usePrefs } from '@/hooks/usePrefs';
import { MODULE_BY_KEY } from '@/constants/modules';
import { NOTE_COLORS, NOTE_TYPES } from '@/constants/options';
import { matches, download } from '@/utils/text';
import { formatDate, relativeFromNow } from '@/utils/dates';
import { cn } from '@/utils/cn';
import type { Note, NoteType } from '@/types/entities';

const TYPE_ICON = { text: Type, list: List, checklist: ListChecks, idea: Lightbulb, reminder: AlarmClock };

function noteBg(color?: string) {
  return color ? `color-mix(in oklab, ${color} 55%, var(--surface))` : undefined;
}

export function exportNoteMarkdown(n: Note) {
  const lines = [`# ${n.title || 'Nota'}`, '', n.content ?? ''];
  if (n.checklist?.length) lines.push('', ...n.checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.text}`));
  if (n.tags?.length) lines.push('', n.tags.map((t) => `#${t}`).join(' '));
  download(new Blob([lines.join('\n')], { type: 'text/markdown' }), `${(n.title || 'nota').replace(/[^\w\- áéíóúñ]/gi, '')}.md`);
}

export default function NotesPage() {
  const meta = MODULE_BY_KEY.notes;
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray(), []);
  const view = (usePrefs((s) => s.views.notes) as 'grid' | 'list') ?? 'grid';
  const setView = usePrefs((s) => s.setView);
  const [q, setQ] = useState('');
  const [type, setType] = useState<string>('');
  const [tag, setTag] = useState('');
  const [category, setCategory] = useState('');
  const [archived, setArchived] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const id = params.get('open');
    if (id) {
      setEditing(id);
      params.delete('open');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const tags = useMemo(() => [...new Set((notes ?? []).flatMap((n) => n.tags ?? []))], [notes]);
  const categories = useMemo(() => [...new Set((notes ?? []).map((n) => n.category).filter(Boolean))] as string[], [notes]);
  const filtered = (notes ?? []).filter(
    (n) => !!n.archived === archived && (!type || n.type === type) && (!tag || n.tags?.includes(tag)) && (!category || n.category === category) && matches(q, n.title, n.content, ...(n.tags ?? []), ...(n.checklist?.map((c) => c.text) ?? [])),
  );
  const pinned = filtered.filter((n) => n.pinned);
  const rest = filtered.filter((n) => !n.pinned);

  const create = async (t: NoteType = 'text') => {
    const n = await createRecord('notes', { title: '', content: '', type: t, checklist: [], tags: [], pinned: 0, archived: 0, color: '' }, { log: false });
    setEditing(n.id);
  };

  const grid = (list: Note[]) => (
    <motion.div layout className={view === 'grid' ? 'columns-2 gap-3 sm:columns-3 xl:columns-4 [&>*]:mb-3' : 'flex flex-col gap-2'}>
      <AnimatePresence initial={false}>
        {list.map((n) => (
          <NoteCard key={n.id} note={n} view={view} onOpen={() => setEditing(n.id)} />
        ))}
      </AnimatePresence>
    </motion.div>
  );

  return (
    <Page wide>
      <PageHeader
        title="Notas"
        subtitle="Ideas, listas y recordatorios que se guardan solos"
        icon={meta.icon}
        color={meta.color}
        actions={
          <>
            <Menu
              items={NOTE_TYPES.map((t) => ({ label: `Nueva nota: ${t.label}`, icon: TYPE_ICON[t.value as NoteType], onSelect: () => create(t.value as NoteType) }))}
              trigger={(open) => <Button variant="secondary" onClick={open} className="hidden sm:inline-flex">Tipo…</Button>}
            />
            <Button variant="primary" icon={Plus} onClick={() => create()}>
              Nota
            </Button>
          </>
        }
      />
      {notes && notes.length > 0 && (
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Buscar notas…" className="min-w-[180px] flex-1" />
            {categories.length > 0 && <Select aria-label="Categoría" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Categoría" options={categories.map((c) => ({ value: c, label: c }))} className="h-10 w-auto text-sm" />}
            {tags.length > 0 && <Select aria-label="Etiqueta" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Etiqueta" options={tags.map((t) => ({ value: t, label: `#${t}` }))} className="h-10 w-auto text-sm" />}
            <Segmented size="sm" value={view} onChange={(v) => setView('notes', v)} options={[{ value: 'grid', label: <LayoutGrid size={15} aria-label="Tarjetas" /> }, { value: 'list', label: <List size={15} aria-label="Lista" /> }]} />
          </div>
          <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <Chip active={!type && !archived} onClick={() => (setType(''), setArchived(false))}>Todas</Chip>
            {NOTE_TYPES.map((t) => (
              <Chip key={t.value} active={type === t.value} onClick={() => setType(type === t.value ? '' : t.value)}>
                {t.label}
              </Chip>
            ))}
            <Chip active={archived} onClick={() => setArchived((a) => !a)}>
              <Archive size={13} /> Archivadas
            </Chip>
          </div>
        </div>
      )}
      {notes?.length === 0 ? (
        <EmptyState icon={StickyNote} color={meta.color} title="Tu primera nota" description="Escribe ideas, listas o recordatorios. Se guardan automáticamente mientras escribes." action={<Button variant="primary" icon={Plus} onClick={() => create()}>Nueva nota</Button>} />
      ) : filtered.length === 0 ? (
        <EmptyState compact icon={StickyNote} title={archived ? 'No hay notas archivadas' : 'Sin resultados'} color={meta.color} />
      ) : (
        <div className="space-y-6">
          {pinned.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 px-1 text-xs font-bold tracking-wider text-muted uppercase"><Pin size={13} /> Fijadas</h3>
              {grid(pinned)}
            </section>
          )}
          {rest.length > 0 && (
            <section>
              {pinned.length > 0 && <h3 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">Otras</h3>}
              {grid(rest)}
            </section>
          )}
        </div>
      )}
      <NoteEditor id={editing} onClose={() => setEditing(null)} />
    </Page>
  );
}

function noteActions(n: Note, onOpen?: () => void): MenuEntry[] {
  return [
    ...(onOpen ? [{ label: 'Abrir', icon: StickyNote, onSelect: onOpen }] : []),
    { label: n.pinned ? 'Desfijar' : 'Fijar', icon: n.pinned ? PinOff : Pin, onSelect: () => setField('notes', n.id, { pinned: n.pinned ? 0 : 1 }) },
    { label: n.archived ? 'Desarchivar' : 'Archivar', icon: n.archived ? ArchiveRestore : Archive, onSelect: () => setField('notes', n.id, { archived: n.archived ? 0 : 1, pinned: 0 }) },
    { label: 'Duplicar', icon: Copy, onSelect: () => duplicate('notes', n.id, { title: n.title ? `${n.title} (copia)` : '' }) },
    { label: 'Exportar (.md)', icon: Download, onSelect: () => exportNoteMarkdown(n) },
    'divider',
    { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('notes', [n.id], { label: n.title ? `«${n.title}»` : 'esta nota' }) },
  ];
}

function NoteCard({ note: n, view, onOpen }: { note: Note; view: 'grid' | 'list'; onOpen: () => void }) {
  const { handlers, menu } = useContextMenu(noteActions(n));
  const Icon = TYPE_ICON[n.type] ?? Type;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      {...handlers}
      onClick={onOpen}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className={cn('group relative cursor-pointer break-inside-avoid rounded-2xl border border-line bg-surface p-4 transition-shadow outline-none hover:shadow-lift focus-visible:ring-2 focus-visible:ring-accent', view === 'list' && 'flex items-start gap-3')}
      style={{ background: noteBg(n.color) }}
    >
      {n.photoIds?.[0] && view === 'grid' && <BlobImage id={n.photoIds[0]} className="-mx-4 -mt-4 mb-3 h-32 rounded-t-2xl" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 truncate font-bold">{n.title || <span className="text-muted">Sin título</span>}</h3>
          {n.pinned ? <Pin size={14} className="mt-1 shrink-0 text-accent-ink" /> : <Icon size={14} className="mt-1 shrink-0 text-muted" />}
        </div>
        {n.content && <p className={cn('mt-1 text-sm whitespace-pre-wrap text-ink-2', view === 'grid' ? 'line-clamp-[8]' : 'line-clamp-2')}>{n.content}</p>}
        {!!n.checklist?.length && (
          <ul className="mt-2 space-y-1">
            {n.checklist.slice(0, view === 'grid' ? 6 : 2).map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <button
                  type="button"
                  aria-label={c.done ? 'Desmarcar' : 'Marcar'}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateRecord('notes', n.id, { checklist: n.checklist!.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) });
                  }}
                  className={cn('flex size-4 shrink-0 items-center justify-center rounded border', c.done ? 'border-accent bg-accent text-white' : 'border-line-strong')}
                >
                  {c.done && <Check size={11} strokeWidth={3} />}
                </button>
                <span className={cn('truncate', c.done && 'text-muted line-through')}>{c.text}</span>
              </li>
            ))}
            {n.checklist.length > (view === 'grid' ? 6 : 2) && <li className="text-xs text-muted">+{n.checklist.length - (view === 'grid' ? 6 : 2)} elementos</li>}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
          {n.tags?.map((t) => (
            <span key={t} className="rounded-full bg-black/5 px-2 py-0.5 font-semibold dark:bg-white/10">#{t}</span>
          ))}
          {n.remindAt && <span className="flex items-center gap-1"><AlarmClock size={12} /> {formatDate(n.remindAt, 'relative')}</span>}
          <span className="ml-auto">{relativeFromNow(n.updatedAt)}</span>
        </div>
      </div>
      <div className="absolute top-2 right-2 opacity-0 transition-opacity group-hover:opacity-100 max-sm:hidden" onClick={(e) => e.stopPropagation()}>
        <Menu items={noteActions(n)} />
      </div>
      {menu}
    </motion.article>
  );
}

/** Editor con guardado automático (debounce) mientras se escribe. */
function NoteEditor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const note = useLiveQuery(async () => (id ? ((await db.notes.get(id)) ?? null) : null), [id]);
  const [draft, setDraft] = useState<Partial<Note>>({});
  const [saved, setSaved] = useState(true);
  const timer = useRef<number | null>(null);
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    if (note && loadedFor.current !== note.id) {
      loadedFor.current = note.id;
      setDraft(note);
      setSaved(true);
    }
    if (!id) loadedFor.current = null;
  }, [note, id]);

  const patch = (p: Partial<Note>) => {
    setDraft((d) => ({ ...d, ...p }));
    setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      if (!id) return;
      await updateRecord('notes', id, p as Record<string, unknown>);
      setSaved(true);
    }, 450);
  };

  const flushAndClose = async () => {
    if (timer.current) clearTimeout(timer.current);
    if (id) {
      const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = draft as Note;
      const empty = !rest.title?.trim() && !rest.content?.trim() && !rest.checklist?.length && !rest.photoIds?.length;
      if (empty) await removeRecords('notes', [id]);
      else if (!saved) await updateRecord('notes', id, rest as unknown as Record<string, unknown>);
    }
    onClose();
  };

  const showChecklist = draft.type === 'checklist' || draft.type === 'list' || !!draft.checklist?.length;

  return (
    <Modal open={!!id && !!note} onClose={flushAndClose} size="lg" mobile="full" className="overflow-hidden" title={<span className="text-xs font-semibold text-muted">{saved ? 'Guardado' : 'Guardando…'}</span>}>
      {note && (
        <div className="-mx-5 -mb-5 min-h-[60vh] px-5 pb-5 sm:-mx-6 sm:px-6" style={{ background: noteBg(draft.color) }}>
          <input value={draft.title ?? ''} onChange={(e) => patch({ title: e.target.value })} placeholder="Título" className="w-full bg-transparent pt-2 text-2xl font-bold outline-none placeholder:text-muted" data-autofocus />
          <div className="scrollbar-none mt-2 flex gap-1.5 overflow-x-auto">
            {NOTE_TYPES.map((t) => (
              <Chip key={t.value} active={draft.type === t.value} onClick={() => patch({ type: t.value as NoteType })}>
                {t.label}
              </Chip>
            ))}
          </div>
          <textarea
            value={draft.content ?? ''}
            onChange={(e) => patch({ content: e.target.value })}
            placeholder={draft.type === 'idea' ? 'Desarrolla tu idea…' : 'Escribe aquí…'}
            className="mt-3 min-h-[160px] w-full resize-none bg-transparent text-[16px] leading-relaxed outline-none placeholder:text-muted"
            style={{ fieldSizing: 'content' } as React.CSSProperties}
          />
          {showChecklist && (
            <div className="mt-2">
              <ChecklistEditor value={draft.checklist} onChange={(checklist) => patch({ checklist })} placeholder={draft.type === 'list' ? 'Añadir a la lista' : 'Añadir elemento'} />
            </div>
          )}
          <div className="mt-5 space-y-4 border-t border-black/5 pt-4 dark:border-white/10">
            <PhotoPicker value={draft.photoIds} onChange={(photoIds) => patch({ photoIds })} />
            <TagsInput value={draft.tags} onChange={(tags) => patch({ tags })} placeholder="Etiquetas (Intro para añadir)" />
            <div className="grid gap-3 sm:grid-cols-2">
              <CategorySelect scope="notes" value={draft.category} onChange={(category) => patch({ category })} />
              <input type="date" value={draft.remindAt ?? ''} onChange={(e) => patch({ remindAt: e.target.value || undefined })} aria-label="Recordar el día" className="h-11 rounded-xl border border-line bg-surface px-3.5 text-[15px]" />
            </div>
            <ColorPicker value={draft.color ?? ''} onChange={(color) => patch({ color })} swatches={NOTE_COLORS} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon={draft.pinned ? PinOff : Pin} onClick={() => patch({ pinned: draft.pinned ? 0 : 1 })}>
                {draft.pinned ? 'Desfijar' : 'Fijar'}
              </Button>
              <Button size="sm" variant="secondary" icon={Archive} onClick={async () => { patch({ archived: draft.archived ? 0 : 1, pinned: 0 }); }}>
                {draft.archived ? 'Desarchivar' : 'Archivar'}
              </Button>
              <Button size="sm" variant="secondary" icon={Download} onClick={() => exportNoteMarkdown(draft as Note)}>
                Exportar
              </Button>
              <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" onClick={() => deleteWithUndo('notes', [note.id], { onDone: onClose, label: draft.title ? `«${draft.title}»` : 'esta nota' })}>
                Eliminar
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
