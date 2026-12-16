import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { Chip, Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import { saveRecord } from '@/database/repositories/base';
import { centsToInput, toCents } from '@/utils/money';
import { usePrefs } from '@/hooks/usePrefs';
import { cn } from '@/utils/cn';
import type { EntityDef, FieldDef } from './types';
import {
  CategorySelect, ChecklistEditor, ChipsSelect, ColorPicker, ContactSelect, ContactsPicker, EmojiPicker, FilePicker,
  IngredientsEditor, PhotoPicker, PrioritySelect, RatingInput, RecurrenceEditor, RelationSelect, ReminderSelect, StepsEditor, TagsInput,
} from './Pickers';
import { AccountSelect } from './AccountPicker';

type Values = Record<string, unknown>;

const REQUIRED = 'Este campo es obligatorio';

function fieldSchema(f: FieldDef) {
  switch (f.type) {
    case 'text':
    case 'textarea':
    case 'select':
    case 'category':
    case 'date':
    case 'time':
      return f.required ? z.string({ error: REQUIRED }).trim().min(1, REQUIRED) : z.string().optional().nullable();
    case 'url':
      return z
        .string()
        .trim()
        .optional()
        .nullable()
        .refine((v) => !v || /^(https?:\/\/|www\.)\S+$/i.test(v), 'Introduce un enlace válido (https://…)');
    case 'money':
      return z
        .string()
        .optional()
        .nullable()
        .refine((v) => !v || /^-?\d{1,3}([.\s]?\d{3})*([.,]\d{1,2})?$|^-?\d+([.,]\d{1,2})?$/.test(v.trim()), 'Importe no válido (ej. 12,50)')
        .refine((v) => !f.required || (!!v && toCents(v) > 0), 'Introduce un importe mayor que 0');
    case 'number':
      return z
        .string()
        .optional()
        .nullable()
        .refine((v) => !v || !Number.isNaN(Number(String(v).replace(',', '.'))), 'Número no válido')
        .refine((v) => !f.required || (v !== '' && v !== undefined && v !== null), REQUIRED)
        .refine((v) => f.min === undefined || !v || Number(String(v).replace(',', '.')) >= f.min, `Mínimo ${f.min}`)
        .refine((v) => f.max === undefined || !v || Number(String(v).replace(',', '.')) <= f.max, `Máximo ${f.max}`);
    case 'account':
      return f.required ? z.string({ error: 'Elige una cuenta' }).min(1, 'Elige una cuenta') : z.string().optional().nullable();
    default:
      // Listas, relaciones, fotos, etc.: siempre opcionales (zod 4 no acepta `undefined` en z.any() dentro de objetos).
      return z.any().optional().nullable();
  }
}

/** Convierte un registro guardado a valores de formulario. */
function toFormValues(def: EntityDef, rec: Values): Values {
  const out: Values = { ...rec };
  for (const f of def.fields) {
    const v = rec[f.name];
    if (f.type === 'money') out[f.name] = v === undefined || v === null ? '' : centsToInput(v as number);
    else if (f.type === 'number') out[f.name] = v === undefined || v === null ? '' : String(v);
    else if (['text', 'textarea', 'select', 'chips', 'category', 'date', 'time', 'url', 'color', 'emoji'].includes(f.type))
      out[f.name] = v === undefined || v === null ? '' : typeof v === 'number' ? String(v) : v;
  }
  return out;
}

/** Convierte los valores del formulario al formato de almacenamiento. */
function fromFormValues(def: EntityDef, values: Values): Values {
  const out: Values = { ...values };
  for (const f of def.fields) {
    const v = values[f.name];
    if (f.type === 'money') out[f.name] = v === '' || v === undefined || v === null ? undefined : toCents(v as string);
    else if (f.type === 'number') out[f.name] = v === '' || v === undefined || v === null ? undefined : Number(String(v).replace(',', '.'));
    else if (typeof v === 'string') {
      const t = v.trim();
      out[f.name] = t === '' ? undefined : t;
      if (f.type === 'url' && t && !/^https?:\/\//i.test(t)) out[f.name] = `https://${t}`;
    }
  }
  return out;
}

const WEEKDAY_OPTIONS = [
  { value: '1', label: 'L' }, { value: '2', label: 'M' }, { value: '3', label: 'X' }, { value: '4', label: 'J' }, { value: '5', label: 'V' }, { value: '6', label: 'S' }, { value: '0', label: 'D' },
];

/** Selección múltiple con chips. */
export function MultiChips({ value = [], onChange, options }: { value?: string[]; onChange: (v: string[]) => void; options: { value: string; label: string; color?: string }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <Chip key={o.value} active={value.includes(o.value)} color={o.color} onClick={() => onChange(value.includes(o.value) ? value.filter((x) => x !== o.value) : [...value, o.value])}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

export interface EntityFormProps {
  def: EntityDef;
  initial?: Values;
  onSaved?: (id: string) => void;
  onCancel?: () => void;
  onDelete?: () => void;
  submitLabel?: string;
}

/** Sustantivos femeninos para la concordancia de los avisos. */
const FEMININE = new Set(['actividad', 'comida', 'fecha', 'hucha', 'liquidación', 'lista', 'mascota', 'nota', 'persona', 'receta', 'tarea']);

export function EntityForm({ def, initial, onSaved, onCancel, onDelete, submitLabel }: EntityFormProps) {
  const isEdit = !!initial?.id && !!initial.createdAt;
  const schema = useMemo(() => z.object(Object.fromEntries(def.fields.map((f) => [f.name, fieldSchema(f)]))).passthrough(), [def]);
  const defaultValues = useMemo(() => toFormValues(def, { ...(def.defaults?.() ?? {}), ...(initial ?? {}) }), [def, initial]);
  const { control, handleSubmit, watch, formState, setValue } = useForm<Values>({ resolver: zodResolver(schema) as never, defaultValues });
  const values = watch();
  // Solo se despliega «Más detalles» si hay datos propios (no valores por defecto) en esos campos.
  const hasAdvancedValue = useMemo(() => {
    const defs = def.defaults?.() ?? {};
    return def.fields.some((f) => {
      if (!f.advanced) return false;
      const v = initial?.[f.name];
      if (v === undefined || v === null || v === '' || v === defs[f.name]) return false;
      return Array.isArray(v) ? v.length > 0 : true;
    });
  }, [def, initial]);
  const [showMore, setShowMore] = useState(hasAdvancedValue);
  const currency = usePrefs((s) => s.currency);

  const submit = handleSubmit(async (raw) => {
    try {
      let data = fromFormValues(def, raw);
      if (def.beforeSave) data = await def.beforeSave(data, initial);
      const id = await saveRecord(def.table, data);
      if (def.afterSave) await def.afterSave(id, data, initial);
      toast.success(isEdit ? 'Cambios guardados' : `${def.singular.charAt(0).toUpperCase()}${def.singular.slice(1)} ${FEMININE.has(def.singular.split(' ')[0]) ? 'creada' : 'creado'}`);
      onSaved?.(id);
    } catch (e) {
      toast.error((e as Error).message || 'No se pudo guardar');
    }
  }, (errors) => {
    // Si el error está en «Más detalles», se despliega para que sea visible.
    if (def.fields.some((f) => f.advanced && errors[f.name])) setShowMore(true);
    toast.error('Revisa los campos marcados');
  });

  const renderField = (f: FieldDef) => {
    if (f.showIf && !f.showIf(values)) return null;
    const error = formState.errors[f.name]?.message as string | undefined;
    return (
      <Field key={`${f.name}:${f.label}`} label={f.label} hint={f.hint} error={error} htmlFor={`f-${f.name}`} optional={!f.required && !['boolean', 'checklist', 'photos'].includes(f.type) && f.type !== 'priority'} className={cn(f.half ? 'sm:col-span-1' : 'sm:col-span-2')}>
        <Controller
          name={f.name}
          control={control}
          render={({ field }) => {
            const v = field.value as never;
            const set = (x: unknown) => field.onChange(x);
            switch (f.type) {
              case 'text':
              case 'url':
                return <Input id={`f-${f.name}`} {...field} value={(v as string) ?? ''} type={f.type === 'url' ? 'url' : 'text'} inputMode={f.type === 'url' ? 'url' : undefined} placeholder={f.placeholder} invalid={!!error} data-autofocus={f === def.fields[0] ? true : undefined} />;
              case 'textarea':
                return <Textarea id={`f-${f.name}`} {...field} value={(v as string) ?? ''} placeholder={f.placeholder} invalid={!!error} />;
              case 'number':
                return <Input id={`f-${f.name}`} {...field} value={(v as string) ?? ''} inputMode="decimal" placeholder={f.placeholder} invalid={!!error} trailing={f.suffix} />;
              case 'money':
                return <Input id={`f-${f.name}`} {...field} value={(v as string) ?? ''} inputMode="decimal" placeholder={f.placeholder ?? '0,00'} invalid={!!error} trailing={currency === 'EUR' ? '€' : currency} />;
              case 'date':
                return <Input id={`f-${f.name}`} type="date" {...field} value={(v as string) ?? ''} invalid={!!error} />;
              case 'time':
                return <Input id={`f-${f.name}`} type="time" {...field} value={(v as string) ?? ''} invalid={!!error} />;
              case 'select':
                return <Select id={`f-${f.name}`} {...field} value={(v as string) ?? ''} options={f.options} placeholder={f.required ? undefined : (f.placeholder ?? '—')} invalid={!!error} />;
              case 'chips':
                return <ChipsSelect value={v} onChange={set} options={f.options ?? []} />;
              case 'category':
                return <CategorySelect value={v} onChange={set} scope={f.scope ?? def.table} base={f.baseOptions} invalid={!!error} placeholder={f.required ? 'Elige una categoría' : 'Sin categoría'} />;
              case 'contact':
                return <ContactSelect value={v} onChange={set} placeholder={f.placeholder} />;
              case 'contacts':
                return <ContactsPicker value={v} onChange={set} />;
              case 'photos':
                return <PhotoPicker value={v} onChange={set} max={f.max ?? 12} />;
              case 'file':
                return (
                  <FilePicker
                    value={v}
                    onChange={(id, meta) => {
                      set(id);
                      if (meta) {
                        setValue('fileType', meta.type);
                        setValue('fileSize', meta.size);
                        if (!values.name) setValue('name', meta.name.replace(/\.[^.]+$/, ''));
                      }
                    }}
                  />
                );
              case 'color':
                return <ColorPicker value={v} onChange={set} swatches={f.options?.map((o) => o.value)} />;
              case 'emoji':
                return <EmojiPicker value={v} onChange={set} />;
              case 'tags':
                return <TagsInput value={v} onChange={set} />;
              case 'rating':
                return <RatingInput value={v} onChange={set} />;
              case 'boolean':
                return <Switch checked={!!v} onChange={set} label={f.placeholder} />;
              case 'priority':
                return <PrioritySelect value={v} onChange={set} />;
              case 'recurrence':
                return <RecurrenceEditor value={v} onChange={set} />;
              case 'reminder':
                return <ReminderSelect value={v} onChange={set} />;
              case 'checklist':
                return <ChecklistEditor value={v} onChange={set} placeholder={f.placeholder} />;
              case 'relation':
                return <RelationSelect value={v} onChange={set} relation={f.relation!} placeholder={f.placeholder} />;
              case 'ingredients':
                return <IngredientsEditor value={v} onChange={set} />;
              case 'steps':
                return <StepsEditor value={v} onChange={set} />;
              case 'account':
                return <AccountSelect value={v} onChange={set} invalid={!!error} />;
              case 'weekdays':
                return <MultiChips value={(v as number[] | undefined)?.map(String)} onChange={(x) => set(x.map(Number))} options={WEEKDAY_OPTIONS} />;
              case 'multiselect':
                return <MultiChips value={v} onChange={set} options={f.options ?? []} />;
              case 'custom':
                return <>{f.render?.(v, set, values)}</>;
            }
          }}
        />
      </Field>
    );
  };

  const main = def.fields.filter((f) => !f.advanced);
  const advanced = def.fields.filter((f) => f.advanced);

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{main.map(renderField)}</div>
      {advanced.length > 0 && (
        <div className="rounded-2xl border border-line">
          <button type="button" onClick={() => setShowMore((s) => !s)} aria-expanded={showMore} className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-ink-2">
            Más detalles
            <motion.span animate={{ rotate: showMore ? 180 : 0 }}>
              <ChevronDown size={18} />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {showMore && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                <div className="grid grid-cols-1 gap-4 px-4 pt-1 pb-4 sm:grid-cols-2">{advanced.map(renderField)}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      <div className="sticky bottom-0 -mx-1 flex items-center gap-2 bg-elev px-1 pt-2 pb-1">
        {isEdit && onDelete && <Button variant="ghost" icon={Trash2} className="text-danger" onClick={onDelete} aria-label="Eliminar" />}
        <div className="flex-1" />
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="primary" loading={formState.isSubmitting}>
          {submitLabel ?? (isEdit ? 'Guardar' : 'Crear')}
        </Button>
      </div>
    </form>
  );
}
