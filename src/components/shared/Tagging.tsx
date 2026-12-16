import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { Plus, Tag as TagIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { toast } from '@/components/ui/Toast';
import { createTag, setRecordTags, tagsOf, useTags } from '@/services/system/tags';
import { db } from '@/database/db';
import { uuid, nowISO } from '@/utils/id';
import { cn } from '@/utils/cn';
import type { Tag } from '@/types/v2';

interface TagStore {
  target: { table: string; ids: string[] } | null;
  open: (table: string, ids: string[]) => void;
  close: () => void;
}

export const useTagStore = create<TagStore>((set) => ({
  target: null,
  open: (table, ids) => set({ target: { table, ids } }),
  close: () => set({ target: null }),
}));

export const openTagAssign = (table: string, ids: string[]) => useTagStore.getState().open(table, ids);

export function TagPill({ tag, active, onClick, size = 'md' }: { tag: Pick<Tag, 'name' | 'color' | 'icon'>; active?: boolean; onClick?: () => void; size?: 'sm' | 'md' }) {
  const Comp = onClick ? 'button' : 'span';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn('inline-flex max-w-full items-center gap-1 truncate rounded-full font-semibold transition-colors', size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1.5 text-sm', active === false && 'opacity-60')}
      style={{ background: `color-mix(in oklab, ${tag.color} ${active ? 30 : 16}%, var(--surface))`, color: `color-mix(in oklab, ${tag.color} 75%, var(--ink))`, boxShadow: active ? `inset 0 0 0 1.5px ${tag.color}` : undefined }}
    >
      {tag.icon ? <span>{tag.icon}</span> : <TagIcon size={size === 'sm' ? 10 : 12} />}
      <span className="truncate">{tag.name}</span>
    </Comp>
  );
}

/** Selector de etiquetas reutilizable (se usa también en formularios). */
export function TagSelector({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const tags = useTags();
  const [name, setName] = useState('');
  const add = async () => {
    if (!name.trim()) return;
    try {
      const t = await createTag(name);
      onChange([...new Set([...value, t.id])]);
      setName('');
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {tags.length === 0 && <p className="text-sm text-muted">Aún no tienes etiquetas. Crea la primera aquí abajo.</p>}
        {tags.map((t) => (
          <TagPill key={t.id} tag={t} active={value.includes(t.id)} onClick={() => onChange(value.includes(t.id) ? value.filter((x) => x !== t.id) : [...value, t.id])} />
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), add())}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nueva etiqueta (ej. Importante)" />
        <Button type="submit" variant="secondary" icon={Plus} disabled={!name.trim()}>Crear</Button>
      </form>
    </div>
  );
}

export function TagAssignHost() {
  const { target, close } = useTagStore();
  const [value, setValue] = useState<string[]>([]);
  useEffect(() => {
    if (!target) return;
    // Con un solo registro se muestran sus etiquetas; con varios se parte de vacío y se añaden.
    if (target.ids.length === 1) tagsOf(target.table, target.ids[0]).then(setValue);
    else setValue([]);
  }, [target]);
  if (!target) return null;
  const single = target.ids.length === 1;
  const save = async () => {
    if (single) await setRecordTags(target.table, target.ids[0], value);
    else {
      const now = nowISO();
      for (const recordId of target.ids)
        for (const tagId of value) {
          const exists = await db.tagLinks.where('[tagId+table+recordId]').equals([tagId, target.table, recordId]).first();
          if (!exists) await db.tagLinks.add({ id: uuid(), tagId, table: target.table, recordId, createdAt: now });
        }
    }
    toast.success('Etiquetas guardadas');
    close();
  };
  return (
    <Modal
      open
      onClose={close}
      title={single ? 'Etiquetas' : `Etiquetar ${target.ids.length} elementos`}
      description="Las etiquetas son comunes a todos los módulos."
      footer={<><Button variant="ghost" onClick={close}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}
    >
      <TagSelector value={value} onChange={setValue} />
    </Modal>
  );
}
