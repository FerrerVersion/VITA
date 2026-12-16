import { useRef, useState, type KeyboardEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion, Reorder } from 'motion/react';
import { Camera, FileText, GripVertical, Plus, Star, Trash2, X } from 'lucide-react';
import { db } from '@/database/db';
import { addCustomCategory } from '@/database/repositories/categories';
import { saveFiles, saveFile, useFileUrl } from '@/storage/files';
import { BlobImage, Avatar } from '@/components/ui/Media';
import { Input, Select, Checkbox, Chip } from '@/components/ui/Field';
import { usePeople, type Person } from '@/services/people';
import { toast } from '@/components/ui/Toast';
import { COLOR_SWATCHES, ICON_EMOJIS, PRIORITIES, UNITS, type Option } from '@/constants/options';
import { WEEKDAY_SHORT } from '@/services/recurrence';
import { uuid } from '@/utils/id';
import { cn } from '@/utils/cn';
import { formatBytes } from '@/utils/text';
import type { ChecklistItem, Ingredient, Recurrence } from '@/types/entities';
import type { RelationConfig } from './types';

/* ---------- Fotografías ---------- */

export function PhotoPicker({ value = [], onChange, max = 12 }: { value?: string[]; onChange: (v: string[]) => void; max?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const room = max - value.length;
      const ids = await saveFiles(Array.from(files).slice(0, Math.max(0, room)));
      onChange(max === 1 ? ids.slice(0, 1) : [...value, ...ids]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <AnimatePresence initial={false}>
        {value.map((id) => (
          <motion.div key={id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="group relative size-20 overflow-hidden rounded-xl">
            <BlobImage id={id} className="size-full" />
            <button type="button" aria-label="Quitar foto" onClick={() => onChange(value.filter((v) => v !== id))} className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur">
              <X size={13} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      {value.length < max && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line-strong text-muted transition-colors hover:border-accent hover:text-accent-ink"
        >
          {busy ? <span className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Camera size={20} />}
          <span className="text-[11px] font-semibold">{max === 1 ? 'Foto' : 'Añadir'}</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple={max > 1} hidden onChange={(e) => add(e.target.files)} />
    </div>
  );
}

/* ---------- Archivo (documentos) ---------- */

export function FilePicker({ value, onChange }: { value?: string; onChange: (id: string | undefined, meta?: { type: string; size: number; name: string }) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const meta = useLiveQuery(async () => (value ? db.files.get(value).then((f) => (f ? { name: f.name, size: f.size, type: f.type } : null)) : null), [value]);
  const [busy, setBusy] = useState(false);
  const url = useFileUrl(value && meta?.type.startsWith('image/') ? value : undefined, 'thumb');
  return (
    <div>
      {value && meta ? (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-2.5">
          {url ? <img src={url} alt="" className="size-11 rounded-lg object-cover" /> : <span className="flex size-11 items-center justify-center rounded-lg bg-surface text-accent-ink"><FileText size={20} /></span>}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{meta.name}</p>
            <p className="text-xs text-muted">{formatBytes(meta.size)}</p>
          </div>
          <button type="button" className="rounded-lg px-2.5 py-1.5 text-sm font-semibold text-accent-ink hover:bg-surface" onClick={() => input.current?.click()}>
            Cambiar
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong py-5 text-sm font-semibold text-muted hover:border-accent hover:text-accent-ink"
        >
          {busy ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Plus size={18} />}
          Seleccionar archivo (PDF, imagen, documento…)
        </button>
      )}
      <input
        ref={input}
        type="file"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          try {
            const id = await saveFile(f);
            onChange(id, { type: f.type || 'application/octet-stream', size: f.size, name: f.name });
          } catch (err) {
            toast.error((err as Error).message);
          } finally {
            setBusy(false);
            e.target.value = '';
          }
        }}
      />
    </div>
  );
}

/* ---------- Categorías con personalización ---------- */

export function CategorySelect({ value, onChange, scope, base = [], invalid, placeholder = 'Sin categoría' }: { value?: string; onChange: (v: string) => void; scope: string; base?: string[]; invalid?: boolean; placeholder?: string }) {
  const custom = useLiveQuery(() => db.categories.where('scope').equals(scope).toArray(), [scope]) ?? [];
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const all = [...new Set([...base, ...custom.map((c) => c.name), ...(value ? [value] : [])])];
  if (creating)
    return (
      <div className="flex gap-2">
        <Input
          autoFocus
          value={name}
          placeholder="Nombre de la categoría"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={async (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (name.trim()) {
                await addCustomCategory(scope, name);
                onChange(name.trim());
              }
              setCreating(false);
              setName('');
            }
            if (e.key === 'Escape') setCreating(false);
          }}
        />
        <button
          type="button"
          className="shrink-0 rounded-xl bg-accent px-4 text-sm font-semibold text-white"
          onClick={async () => {
            if (name.trim()) {
              await addCustomCategory(scope, name);
              onChange(name.trim());
            }
            setCreating(false);
            setName('');
          }}
        >
          Crear
        </button>
      </div>
    );
  return (
    <Select
      value={value ?? ''}
      invalid={invalid}
      onChange={(e) => (e.target.value === '__new' ? setCreating(true) : onChange(e.target.value))}
      placeholder={placeholder}
      options={all.map((c) => ({ value: c, label: c }))}
    >
      <option value="__new">＋ Nueva categoría…</option>
    </Select>
  );
}

/* ---------- Contactos ---------- */

export function useContacts() {
  return useLiveQuery(() => db.contacts.orderBy('name').toArray(), []) ?? [];
}

export function ContactSelect({ value, onChange, placeholder = 'Nadie' }: { value?: string; onChange: (v: string | undefined) => void; placeholder?: string }) {
  const { people } = usePeople();
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} placeholder={placeholder} options={people.map((p) => ({ value: p.id, label: p.fullName }))} />
  );
}

/** Persona con su foto (o iniciales) y nombre. */
export function PersonChip({ person, active, onClick, size = 26 }: { person: Person; active?: boolean; onClick?: () => void; size?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn('flex h-9 max-w-full min-w-0 items-center gap-2 rounded-full border pr-3 pl-1 text-[13px] font-semibold transition-colors', active ? 'border-transparent bg-ink text-bg' : 'border-line bg-surface text-ink-2 hover:border-line-strong')}
    >
      <Avatar photoId={person.photoId} name={person.name} emoji={person.emoji} color={person.color} size={size} />
      <span className="truncate">{person.name}</span>
    </button>
  );
}

/** Selección de una persona (perfil o contacto) con fotografías. */
export function PersonPicker({ value, onChange, ids }: { value?: string; onChange: (v: string) => void; ids?: string[] }) {
  const { people } = usePeople();
  const list = ids ? people.filter((p) => ids.includes(p.id)) : people;
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {list.map((p) => (
        <PersonChip key={p.id} person={p} active={value === p.id} onClick={() => onChange(p.id)} />
      ))}
    </div>
  );
}

export function ContactsPicker({ value = [], onChange, includeMe }: { value?: string[]; onChange: (v: string[]) => void; includeMe?: boolean }) {
  const { people } = usePeople();
  const list = includeMe ? people : people.filter((p) => !p.isMe);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  if (!list.length) return <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-[13px] text-muted">Añade personas en el módulo «Personas» para relacionarlas aquí.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((p) => (
        <PersonChip key={p.id} person={p} active={value.includes(p.id)} onClick={() => toggle(p.id)} />
      ))}
    </div>
  );
}

export function ContactChips({ ids, size = 24 }: { ids?: string[]; size?: number }) {
  const contacts = useContacts();
  const list = contacts.filter((c) => ids?.includes(c.id));
  if (!list.length) return null;
  return (
    <div className="flex -space-x-1.5">
      {list.slice(0, 5).map((c) => (
        <Avatar key={c.id} photoId={c.photoIds?.[0]} name={c.name} lastName={c.lastName} color={c.color} size={size} className="ring-2 ring-surface" />
      ))}
      {list.length > 5 && <span className="flex items-center justify-center rounded-full bg-surface-3 text-[10px] font-bold ring-2 ring-surface" style={{ width: size, height: size }}>+{list.length - 5}</span>}
    </div>
  );
}

/* ---------- Color, emoji, etiquetas, valoración, prioridad ---------- */

export function ColorPicker({ value, onChange, swatches = COLOR_SWATCHES }: { value?: string; onChange: (v: string) => void; swatches?: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {swatches.map((c) => (
        <button
          key={c || 'none'}
          type="button"
          aria-label={c ? `Color ${c}` : 'Sin color'}
          onClick={() => onChange(c)}
          className={cn('size-8 rounded-full border border-black/5 transition-transform hover:scale-110', value === c && 'ring-2 ring-ink ring-offset-2 ring-offset-elev')}
          style={{ background: c || 'var(--surface-2)' }}
        />
      ))}
      <label className="relative flex size-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-line-strong text-muted" title="Color personalizado">
        <Plus size={14} />
        <input type="color" value={value || '#78998c'} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

export function EmojiPicker({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {ICON_EMOJIS.map((e) => (
        <button key={e} type="button" onClick={() => onChange(e)} className={cn('flex size-9 items-center justify-center rounded-xl text-lg transition-colors hover:bg-surface-2', value === e && 'bg-accent-soft ring-2 ring-accent')}>
          {e}
        </button>
      ))}
    </div>
  );
}

export function TagsInput({ value = [], onChange, placeholder = 'Escribe y pulsa Intro' }: { value?: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState('');
  const commit = () => {
    const t = text.trim().replace(/^#/, '');
    if (t && !value.includes(t)) onChange([...value, t]);
    setText('');
  };
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-1.5 focus-within:border-accent">
      {value.map((t) => (
        <span key={t} className="flex items-center gap-1 rounded-full bg-accent-soft py-0.5 pr-1 pl-2.5 text-[13px] font-semibold text-accent-ink">
          #{t}
          <button type="button" aria-label={`Quitar ${t}`} onClick={() => onChange(value.filter((v) => v !== t))} className="rounded-full p-0.5 hover:bg-black/10">
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }}
        placeholder={value.length ? '' : placeholder}
        className="min-w-[120px] flex-1 bg-transparent px-1.5 py-1 text-[15px] outline-none placeholder:text-muted"
      />
    </div>
  );
}

export function RatingInput({ value = 0, onChange, readOnly, size = 22 }: { value?: number; onChange?: (v: number) => void; readOnly?: boolean; size?: number }) {
  return (
    <div className="flex gap-0.5" role={readOnly ? 'img' : 'radiogroup'} aria-label={`Valoración: ${value} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={readOnly} onClick={() => onChange?.(n === value ? 0 : n)} className="p-0.5 disabled:cursor-default" aria-label={`${n} estrellas`}>
          <Star size={size} className={n <= value ? 'fill-warning text-warning' : 'text-line-strong'} />
        </button>
      ))}
    </div>
  );
}

export function PrioritySelect({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {PRIORITIES.map((p) => (
        <button
          key={p.value}
          type="button"
          onClick={() => onChange(p.value)}
          aria-pressed={value === p.value}
          className={cn('flex h-10 items-center justify-center gap-1.5 rounded-xl border text-[13px] font-semibold transition-colors', value === p.value ? 'border-transparent text-white' : 'border-line bg-surface text-ink-2')}
          style={value === p.value ? { background: p.color } : undefined}
        >
          {value !== p.value && <span className="size-2 rounded-full" style={{ background: p.color }} />}
          {p.label}
        </button>
      ))}
    </div>
  );
}

export function ChipsSelect({ value, onChange, options }: { value?: string; onChange: (v: string) => void; options: Option[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <Chip key={o.value} active={value === o.value} onClick={() => onChange(o.value)} color={o.color}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

/* ---------- Recurrencia ---------- */

export function RecurrenceEditor({ value, onChange }: { value?: Recurrence; onChange: (v: Recurrence | undefined) => void }) {
  const freq = value?.freq ?? '';
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="space-y-2.5">
      <Select
        value={freq}
        onChange={(e) => {
          const f = e.target.value as Recurrence['freq'] | '';
          if (!f) return onChange(undefined);
          onChange({ freq: f, interval: 1, weekdays: f === 'weekdays' ? [1, 3, 5] : undefined, intervalUnit: f === 'interval' ? 'day' : undefined, until: value?.until });
        }}
        options={[
          { value: '', label: 'No se repite' },
          { value: 'daily', label: 'Diaria' },
          { value: 'weekly', label: 'Semanal' },
          { value: 'monthly', label: 'Mensual' },
          { value: 'yearly', label: 'Anual' },
          { value: 'weekdays', label: 'Días concretos de la semana' },
          { value: 'interval', label: 'Intervalo personalizado' },
        ]}
      />
      {value?.freq === 'weekdays' && (
        <div className="flex gap-1.5">
          {order.map((d) => {
            const on = value.weekdays?.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ ...value, weekdays: on ? value.weekdays!.filter((x) => x !== d) : [...(value.weekdays ?? []), d] })}
                className={cn('flex size-10 items-center justify-center rounded-full text-sm font-bold transition-colors', on ? 'bg-accent text-white' : 'bg-surface-2 text-ink-2')}
              >
                {WEEKDAY_SHORT[d]}
              </button>
            );
          })}
        </div>
      )}
      {value?.freq === 'interval' && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">Cada</span>
          <Input type="number" min={1} value={value.interval ?? 1} onChange={(e) => onChange({ ...value, interval: Math.max(1, Number(e.target.value) || 1) })} className="w-20" />
          <Select value={value.intervalUnit ?? 'day'} onChange={(e) => onChange({ ...value, intervalUnit: e.target.value as 'day' })} options={[{ value: 'day', label: 'días' }, { value: 'week', label: 'semanas' }, { value: 'month', label: 'meses' }]} />
        </div>
      )}
      {value && (
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-sm text-muted">Hasta</span>
          <Input type="date" value={value.until ?? ''} onChange={(e) => onChange({ ...value, until: e.target.value || undefined })} />
        </div>
      )}
    </div>
  );
}

export function ReminderSelect({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <Select
      value={value === undefined ? '' : String(value)}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      options={[
        { value: '', label: 'Sin recordatorio' },
        { value: '0', label: 'En el momento' },
        { value: '15', label: '15 minutos antes' },
        { value: '60', label: '1 hora antes' },
        { value: '1440', label: '1 día antes' },
        { value: '10080', label: '1 semana antes' },
      ]}
    />
  );
}

/* ---------- Listas: checklist, ingredientes, pasos ---------- */

export function ChecklistEditor({ value = [], onChange, placeholder = 'Añadir elemento' }: { value?: ChecklistItem[]; onChange: (v: ChecklistItem[]) => void; placeholder?: string }) {
  const [text, setText] = useState('');
  const add = () => {
    if (!text.trim()) return;
    onChange([...value, { id: uuid(), text: text.trim(), done: false }]);
    setText('');
  };
  return (
    <div className="space-y-1.5">
      <Reorder.Group axis="y" values={value} onReorder={onChange} className="space-y-1">
        {value.map((item) => (
          <Reorder.Item key={item.id} value={item} className="flex items-center gap-2 rounded-xl bg-surface-2 px-2 py-1.5">
            <GripVertical size={15} className="shrink-0 cursor-grab text-muted" />
            <Checkbox checked={item.done} onChange={(done) => onChange(value.map((v) => (v.id === item.id ? { ...v, done } : v)))} />
            <input
              value={item.text}
              onChange={(e) => onChange(value.map((v) => (v.id === item.id ? { ...v, text: e.target.value } : v)))}
              className={cn('min-w-0 flex-1 bg-transparent text-[15px] outline-none', item.done && 'text-muted line-through')}
            />
            <button type="button" aria-label="Eliminar" onClick={() => onChange(value.filter((v) => v.id !== item.id))} className="rounded-lg p-1 text-muted hover:text-danger">
              <X size={15} />
            </button>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <div className="flex gap-2">
        <Input value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <button type="button" aria-label="Añadir" onClick={add} className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
}

export function IngredientsEditor({ value = [], onChange }: { value?: Ingredient[]; onChange: (v: Ingredient[]) => void }) {
  const update = (id: string, patch: Partial<Ingredient>) => onChange(value.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  return (
    <div className="space-y-2">
      {value.map((ing) => (
        <div key={ing.id} className="flex items-center gap-1.5">
          <Input value={ing.quantity ?? ''} inputMode="decimal" placeholder="Cant." className="w-20 px-2.5" onChange={(e) => update(ing.id, { quantity: e.target.value === '' ? undefined : Number(e.target.value.replace(',', '.')) })} />
          <Select value={ing.unit ?? ''} onChange={(e) => update(ing.id, { unit: e.target.value || undefined })} options={UNITS.map((u) => ({ value: u, label: u }))} placeholder="—" className="w-24 px-2.5" />
          <Input value={ing.name} placeholder="Ingrediente" onChange={(e) => update(ing.id, { name: e.target.value })} />
          <button type="button" aria-label="Eliminar ingrediente" onClick={() => onChange(value.filter((v) => v.id !== ing.id))} className="shrink-0 rounded-lg p-2 text-muted hover:text-danger">
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { id: uuid(), name: '' }])} className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-semibold text-accent-ink hover:bg-accent-soft">
        <Plus size={16} /> Añadir ingrediente
      </button>
    </div>
  );
}

export function StepsEditor({ value = [], onChange }: { value?: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-2">
      {value.map((s, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="mt-2.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink">{i + 1}</span>
          <textarea
            value={s}
            rows={2}
            onChange={(e) => onChange(value.map((v, j) => (j === i ? e.target.value : v)))}
            className="min-w-0 flex-1 resize-y rounded-xl border border-line bg-surface px-3 py-2 text-[15px] outline-none focus:border-accent"
            placeholder={`Paso ${i + 1}`}
          />
          <button type="button" aria-label="Eliminar paso" onClick={() => onChange(value.filter((_, j) => j !== i))} className="mt-1.5 shrink-0 rounded-lg p-2 text-muted hover:text-danger">
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, ''])} className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-semibold text-accent-ink hover:bg-accent-soft">
        <Plus size={16} /> Añadir paso
      </button>
    </div>
  );
}

/* ---------- Relación con otra tabla ---------- */

export function RelationSelect({ value, onChange, relation, placeholder = 'Ninguno' }: { value?: string; onChange: (v: string | undefined) => void; relation: RelationConfig; placeholder?: string }) {
  const rows = useLiveQuery(() => db.table(relation.table).toArray(), [relation.table]) ?? [];
  const opts = rows.filter((r) => !relation.filter || relation.filter(r) || r.id === value).map((r) => ({ value: r.id as string, label: relation.label(r) }));
  return <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} placeholder={placeholder} options={opts} />;
}
