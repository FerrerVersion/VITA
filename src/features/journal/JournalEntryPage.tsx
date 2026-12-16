import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookHeart, Check, Heart, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { removeRecords, updateRecord } from '@/database/repositories/base';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Chip, Field, Input } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { ContactsPicker, PhotoPicker, RelationSelect, TagsInput } from '@/components/shared/Pickers';
import { deleteWithUndo } from '@/components/shared/actions';
import { MOOD_EMOJI } from '@/services/life/health';
import { logEvent } from '@/services/system/activityLog';
import { capitalize, fmt } from '@/utils/dates';
import type { JournalEntry } from '@/types/v2';

/** Editor con guardado automático (cada pocos segundos y al salir). */
export default function JournalEntryPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const entry = useLiveQuery(async () => (await db.journal.get(id)) ?? null, [id]);
  const [draft, setDraft] = useState<JournalEntry | null>(null);
  const [saved, setSaved] = useState(true);
  const loaded = useRef(false);
  useEffect(() => {
    if (entry && !loaded.current) {
      setDraft(entry);
      loaded.current = true;
    }
  }, [entry]);
  useEffect(() => {
    if (!draft || saved) return;
    const t = window.setTimeout(async () => {
      const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = draft;
      await updateRecord('journal', draft.id, rest as unknown as Record<string, unknown>);
      setSaved(true);
    }, 700);
    return () => clearTimeout(t);
  }, [draft, saved]);
  const set = (patch: Partial<JournalEntry>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setSaved(false);
  };
  const close = async () => {
    if (draft) {
      const empty = !draft.title?.trim() && !draft.text.trim() && !draft.photoIds?.length;
      const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = draft;
      if (empty) await removeRecords('journal', [draft.id]);
      else {
        await updateRecord('journal', draft.id, rest as unknown as Record<string, unknown>);
        if (draft.createdAt === draft.updatedAt || !entry?.text) await logEvent({ table: 'journal', recordId: draft.id, action: 'created', title: draft.title || 'Entrada del diario' });
      }
    }
    nav('/diario');
  };
  if (entry === undefined || (entry && !draft)) return <Page><div className="h-60" /></Page>;
  if (!entry || !draft) return <Page><EmptyState icon={BookHeart} title="Entrada no encontrada" action={<Button onClick={() => nav('/diario')}>Volver</Button>} /></Page>;

  return (
    <Page>
      <div className="mx-auto max-w-2xl">
        <div className="mb-4 flex items-center gap-2">
          <Button variant="ghost" icon={Check} onClick={close}>Listo</Button>
          <span className="text-xs text-muted">{saved ? 'Guardado' : 'Guardando…'}</span>
          <div className="flex-1" />
          <IconButton icon={Heart} label={draft.favorite ? 'Quitar de favoritas' : 'Marcar favorita'} onClick={() => set({ favorite: draft.favorite ? 0 : 1 })} className={draft.favorite ? 'text-[#D07A8C]' : ''} />
          <IconButton icon={Trash2} label="Eliminar" onClick={() => deleteWithUndo('journal', [draft.id], { onDone: () => nav('/diario') })} />
        </div>
        <article className="rounded-3xl bg-[color-mix(in_oklab,#C27B8E_7%,var(--surface))] p-5 shadow-soft sm:p-8">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} className="h-9 w-auto" aria-label="Fecha" />
            <Input type="time" value={draft.time ?? ''} onChange={(e) => set({ time: e.target.value })} className="h-9 w-auto" aria-label="Hora" />
            <span>{capitalize(fmt(draft.date, 'EEEE'))}</span>
          </div>
          <input value={draft.title ?? ''} onChange={(e) => set({ title: e.target.value })} placeholder="Título" className="w-full bg-transparent font-serif text-3xl font-semibold outline-none placeholder:text-muted/60" />
          <div className="my-3 flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5].map((m) => <Chip key={m} active={draft.mood === m} onClick={() => set({ mood: draft.mood === m ? undefined : m })}>{MOOD_EMOJI[m]}</Chip>)}
          </div>
          <textarea autoFocus value={draft.text} onChange={(e) => set({ text: e.target.value })} placeholder="Escribe…" rows={14} className="w-full resize-y bg-transparent font-serif text-[17px] leading-relaxed outline-none placeholder:text-muted/60" />
        </article>
        <section className="card mt-4 grid gap-4 p-4 sm:grid-cols-2">
          <Field label="Fotografías" className="sm:col-span-2"><PhotoPicker value={draft.photoIds} onChange={(photoIds) => set({ photoIds })} /></Field>
          <Field label="Ubicación"><Input value={draft.location ?? ''} onChange={(e) => set({ location: e.target.value })} placeholder="Dónde estabas" /></Field>
          <Field label="Etiquetas"><TagsInput value={draft.tags} onChange={(tags) => set({ tags })} /></Field>
          <Field label="Personas" className="sm:col-span-2"><ContactsPicker value={draft.contactIds} onChange={(contactIds) => set({ contactIds })} /></Field>
          <Field label="Actividades"><TagsInput value={draft.activities} onChange={(activities) => set({ activities })} placeholder="Paseo, cine…" /></Field>
          <Field label="Viaje"><RelationSelect value={draft.tripId} onChange={(tripId) => set({ tripId })} relation={{ table: 'trips', label: (r) => r.name }} /></Field>
          <Field label="Plan"><RelationSelect value={draft.planId} onChange={(planId) => set({ planId })} relation={{ table: 'plans', label: (r) => r.title }} /></Field>
          <Field label="Recuerdo"><RelationSelect value={draft.memoryId} onChange={(memoryId) => set({ memoryId })} relation={{ table: 'memories', label: (r) => r.title }} /></Field>
        </section>
      </div>
    </Page>
  );
}
