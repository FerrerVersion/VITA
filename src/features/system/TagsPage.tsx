import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Combine, Pencil, Plus, Tag as TagIcon, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { confirm } from '@/components/ui/Confirm';
import { toast } from '@/components/ui/Toast';
import { ColorPicker, EmojiPicker } from '@/components/shared/Pickers';
import { IconTile } from '@/components/shared/EntityList';
import { TagPill } from '@/components/shared/Tagging';
import { createTag, deleteTag, mergeTags, updateTag, useTags, TAG_COLORS } from '@/services/system/tags';
import { resolveRecords } from '@/services/system/resolve';
import { MODULE_BY_KEY, MODULE_BY_TABLE } from '@/constants/modules';
import type { Tag } from '@/types/v2';

export default function TagsPage() {
  const meta = MODULE_BY_KEY.tags;
  const tags = useTags();
  const [params, setParams] = useSearchParams();
  const selected = params.get('tag') ?? '';
  const [editing, setEditing] = useState<Partial<Tag> | null>(null);
  const [merging, setMerging] = useState<string[] | null>(null);
  const counts = useLiveQuery(async () => {
    const m: Record<string, number> = {};
    await db.tagLinks.each((l) => (m[l.tagId] = (m[l.tagId] ?? 0) + 1));
    return m;
  }, []) ?? {};
  const records = useLiveQuery(async () => {
    if (!selected) return [];
    const links = await db.tagLinks.where('tagId').equals(selected).toArray();
    return resolveRecords(links);
  }, [selected]);
  const current = tags.find((t) => t.id === selected);

  const save = async () => {
    if (!editing?.name?.trim()) return toast.error('Escribe un nombre');
    try {
      if (editing.id) await updateTag(editing.id, editing);
      else await createTag(editing.name, editing.color, { icon: editing.icon, description: editing.description });
      setEditing(null);
      toast.success('Etiqueta guardada');
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Page wide>
      <PageHeader title="Etiquetas" subtitle="Una misma etiqueta para todos tus módulos" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => setEditing({ color: TAG_COLORS[tags.length % TAG_COLORS.length] })}>Nueva etiqueta</Button>} />
      {!tags.length ? (
        <EmptyState icon={TagIcon} title="Sin etiquetas" description="Crea etiquetas como «Importante», «Casa» o «Trabajo» y úsalas en tareas, notas, gastos, viajes…" color={meta.color} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <section className="card p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="font-bold">Todas</h3>
              <Button size="sm" variant="ghost" icon={Combine} onClick={() => setMerging([])}>Combinar</Button>
            </div>
            <ul className="flex flex-col gap-1">
              {tags.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setParams({ tag: t.id })} className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-surface-2 ${selected === t.id ? 'bg-surface-2' : ''}`}>
                    <span className="size-3 shrink-0 rounded-full" style={{ background: t.color }} />
                    <span className="min-w-0 flex-1 truncate font-medium">{t.icon ? `${t.icon} ` : ''}{t.name}</span>
                    <span className="text-xs text-muted tabular">{counts[t.id] ?? 0}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section>
            {!current ? (
              <EmptyState compact icon={TagIcon} title="Elige una etiqueta" description="Verás todos los registros que la usan, sea cual sea su módulo." color={meta.color} />
            ) : (
              <div className="space-y-3">
                <div className="card flex flex-wrap items-center gap-3 p-4">
                  <TagPill tag={current} active />
                  <p className="min-w-0 flex-1 text-sm text-muted">{current.description || `${records?.length ?? 0} registros`}</p>
                  <IconButton icon={Pencil} label="Editar" size="sm" onClick={() => setEditing(current)} />
                  <IconButton icon={Trash2} label="Eliminar" size="sm" onClick={async () => {
                    if (!(await confirm({ title: `¿Eliminar «${current.name}»?`, message: 'Se quitará de todos los registros; los registros no se borran.', confirmLabel: 'Eliminar', danger: true }))) return;
                    await deleteTag(current.id);
                    setParams({});
                  }} />
                </div>
                {!records?.length ? (
                  <p className="card p-6 text-center text-sm text-muted">Ningún registro usa esta etiqueta todavía. Asígnala desde el menú (⋯) de cualquier elemento.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {records.map((r) => {
                      const m = MODULE_BY_TABLE[r.table];
                      return (
                        <Link key={`${r.table}:${r.id}`} to={r.link ?? '#'} className="card flex items-center gap-3 p-3 hover:shadow-soft">
                          {m ? <IconTile icon={m.icon} color={m.color} size={38} /> : <IconTile icon={TagIcon} size={38} />}
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{r.title}</span>
                            <span className="block truncate text-xs text-muted">{[r.moduleLabel, r.subtitle].filter(Boolean).join(' · ')}</span>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar etiqueta' : 'Nueva etiqueta'} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
        {editing && (
          <div className="space-y-4">
            <Field label="Nombre"><Input autoFocus value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Importante" /></Field>
            <Field label="Color"><ColorPicker value={editing.color} onChange={(color) => setEditing({ ...editing, color })} swatches={TAG_COLORS} /></Field>
            <Field label="Icono" optional><EmojiPicker value={editing.icon} onChange={(icon) => setEditing({ ...editing, icon })} /></Field>
            <Field label="Descripción" optional><Textarea rows={2} value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
          </div>
        )}
      </Modal>

      <Modal open={!!merging} onClose={() => setMerging(null)} title="Combinar etiquetas" description="Marca las etiquetas a combinar. La primera que marques se conserva y recibe los registros de las demás."
        footer={<><Button variant="ghost" onClick={() => setMerging(null)}>Cancelar</Button><Button variant="primary" disabled={(merging?.length ?? 0) < 2} onClick={async () => {
          const [target, ...rest] = merging!;
          await mergeTags(target, rest);
          setMerging(null);
          setParams({ tag: target });
          toast.success('Etiquetas combinadas');
        }}>Combinar</Button></>}>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => {
            const idx = merging?.indexOf(t.id) ?? -1;
            return <TagPill key={t.id} tag={{ ...t, name: idx === 0 ? `${t.name} (se conserva)` : t.name }} active={idx >= 0} onClick={() => setMerging((m) => (m ? (m.includes(t.id) ? m.filter((x) => x !== t.id) : [...m, t.id]) : m))} />;
          })}
        </div>
      </Modal>
    </Page>
  );
}
