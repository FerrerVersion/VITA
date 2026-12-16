import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { LayoutTemplate, Play, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge, Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { prompt } from '@/components/ui/Prompt';
import { toast } from '@/components/ui/Toast';
import { EntityList, RowContent } from '@/components/shared/EntityList';
import { EDITABLE_KINDS, TEMPLATE_KIND_LABELS, applyTemplate, linesOf } from '@/services/system/templates';
import { MODULE_BY_KEY } from '@/constants/modules';
import type { EntityDef } from '@/components/shared/types';
import type { Template, TemplateKind } from '@/types/v2';

const def: EntityDef = { key: 'template', table: 'templates', singular: 'plantilla', newLabel: 'Nueva plantilla', fields: [] };

export default function TemplatesPage() {
  const meta = MODULE_BY_KEY.templates;
  const nav = useNavigate();
  const templates = useLiveQuery(() => db.templates.toArray(), []);
  const [edit, setEdit] = useState<Partial<Template> | null>(null);
  const applyOne = async (t: Template) => {
    let opts: { tripId?: string; name?: string } = {};
    if (t.kind === 'trip') {
      const trips = await db.trips.filter((x) => x.status !== 'cancelled' && x.status !== 'finished').toArray();
      if (!trips.length) return toast.info('Crea primero un viaje');
      const v = await prompt({ title: 'Aplicar a un viaje', fields: [{ name: 'tripId', label: 'Viaje', type: 'select', required: true, options: trips.map((x) => ({ value: x.id, label: x.name })) }], initial: { tripId: trips[0].id } });
      if (!v) return;
      opts = { tripId: v.tripId as string };
    } else if (t.kind === 'project' || t.kind === 'shoppingList' || t.kind === 'checklist') {
      const v = await prompt({ title: 'Usar plantilla', fields: [{ name: 'name', label: 'Nombre', type: 'text', required: true }], initial: { name: t.name } });
      if (!v) return;
      opts = { name: v.name as string };
    }
    const r = await applyTemplate(t, opts);
    toast.success(r.count ? `Creado a partir de «${t.name}»` : 'No había nada nuevo que añadir');
    if (r.link) nav(r.link);
  };
  return (
    <Page wide>
      <PageHeader title="Plantillas" subtitle="Reutiliza listas, proyectos, viajes y entradas del diario" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => setEdit({ kind: 'tasks', name: '', data: { lines: [] } })}>Nueva plantilla</Button>} />
      <EntityList<Template>
        def={def}
        items={templates}
        search={(t) => [t.name, t.description, TEMPLATE_KIND_LABELS[t.kind]]}
        filters={[{ key: 'kind', label: 'Tipo', options: Object.entries(TEMPLATE_KIND_LABELS).map(([value, label]) => ({ value, label: label! })), get: (t) => t.kind }]}
        onEdit={(t) => (EDITABLE_KINDS.includes(t.kind) ? setEdit(t) : prompt({ title: 'Renombrar plantilla', fields: [{ name: 'name', label: 'Nombre', type: 'text', required: true }], initial: { name: t.name } }).then((v) => v && updateRecord('templates', t.id, { name: v.name })))}
        extraActions={(t) => [{ label: 'Usar', icon: Play, onSelect: () => applyOne(t) }]}
        renderRow={(t) => <RowContent title={`${t.icon ?? ''} ${t.name}`.trim()} subtitle={t.description ?? (linesOf(t).length ? `${linesOf(t).length} elementos` : undefined)} meta={<Badge>{TEMPLATE_KIND_LABELS[t.kind] ?? t.kind}</Badge>} trailing={<Button size="sm" variant="soft" icon={Play} onClick={(e) => { e.stopPropagation(); applyOne(t); }}>Usar</Button>} />}
        empty={{ icon: LayoutTemplate, title: 'Sin plantillas', description: 'Crea plantillas aquí o guárdalas desde un proyecto, un viaje o el diario.', color: meta.color }}
      />
      <TemplateEditor value={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}

function TemplateEditor({ value, onClose }: { value: Partial<Template> | null; onClose: () => void }) {
  const [kind, setKind] = useState<TemplateKind>('tasks');
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [key, setKey] = useState<string | undefined>();
  if (value && key !== (value.id ?? 'new')) {
    setKey(value.id ?? 'new');
    setKind(value.kind ?? 'tasks');
    setName(value.name ?? '');
    setTitle((value.data?.title as string) ?? '');
    setBody(value.kind === 'journal' ? ((value.data?.text as string) ?? '') : linesOf({ data: value.data ?? {} }).join('\n'));
  }
  if (!value && key) setKey(undefined);
  const save = async () => {
    if (!name.trim()) return toast.error('Ponle un nombre');
    const data = kind === 'journal' ? { title, text: body } : { lines: body.split('\n').map((l) => l.trim()).filter(Boolean) };
    if (value?.id) await updateRecord('templates', value.id, { name: name.trim(), kind, data });
    else await createRecord('templates', { name: name.trim(), kind, data });
    toast.success('Plantilla guardada');
    onClose();
  };
  return (
    <Modal open={!!value} onClose={onClose} title={value?.id ? 'Editar plantilla' : 'Nueva plantilla'} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <Field label="Tipo"><Select value={kind} onChange={(e) => setKind(e.target.value as TemplateKind)} disabled={!!value?.id} options={EDITABLE_KINDS.map((k) => ({ value: k, label: TEMPLATE_KIND_LABELS[k]! }))} /></Field>
        <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        {kind === 'journal' && <Field label="Título de la entrada"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>}
        <Field label={kind === 'journal' ? 'Texto inicial' : 'Elementos (uno por línea)'}><Textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
