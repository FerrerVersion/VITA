import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { create } from 'zustand';
import { ShoppingCart } from 'lucide-react';
import { db } from '@/database/db';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Checkbox, Select } from '@/components/ui/Field';
import { toast } from '@/components/ui/Toast';
import { addToList, ensureDefaultList } from './service';

export interface ShoppingCandidate {
  name: string;
  quantity?: number;
  unit?: string;
  category?: string;
  sourceRecipeId?: string;
  /** Si es false, aparece desmarcado (p. ej. ya hay existencias). */
  checked?: boolean;
  hint?: string;
}

const useStore = create<{ items: ShoppingCandidate[] | null; title?: string; set: (items: ShoppingCandidate[] | null, title?: string) => void }>((set) => ({
  items: null,
  set: (items, title) => set({ items, title }),
}));

/** Abre el selector para añadir productos a una lista de la compra. */
export function addToShopping(items: ShoppingCandidate[], title?: string) {
  if (!items.length) {
    toast.info('No hay nada que añadir');
    return;
  }
  useStore.getState().set(items, title);
}

export function AddToShoppingHost() {
  const { items, title, set } = useStore();
  const lists = useLiveQuery(() => db.shoppingLists.where('status').equals('active').toArray(), []);
  const [listId, setListId] = useState('');
  const [checked, setChecked] = useState<boolean[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (items) setChecked(items.map((i) => i.checked !== false));
  }, [items]);
  useEffect(() => {
    if (lists?.length && !lists.some((l) => l.id === listId)) setListId(lists[0].id);
  }, [lists, listId]);

  const close = () => set(null);
  const submit = async () => {
    if (!items) return;
    setBusy(true);
    try {
      const id = listId || (await ensureDefaultList());
      const chosen = items.filter((_, i) => checked[i]);
      for (const it of chosen) {
        await addToList(id, { name: it.name, quantity: it.quantity, unit: it.unit, category: it.category, sourceRecipeId: it.sourceRecipeId });
      }
      const list = await db.shoppingLists.get(id);
      toast.success(`${chosen.length} ${chosen.length === 1 ? 'producto añadido' : 'productos añadidos'} a «${list?.name ?? 'la lista'}»`);
      close();
    } finally {
      setBusy(false);
    }
  };
  const count = checked.filter(Boolean).length;

  return (
    <Modal
      open={!!items}
      onClose={close}
      title={title ?? 'Añadir a la compra'}
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancelar</Button>
          <Button variant="primary" icon={ShoppingCart} onClick={submit} disabled={!count || busy}>Añadir {count}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {lists && lists.length > 0 ? (
          <Select value={listId} onChange={(e) => setListId(e.target.value)} options={lists.map((l) => ({ value: l.id, label: `${l.icon ?? '🛒'} ${l.name}` }))} aria-label="Lista de destino" />
        ) : (
          <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted">Se creará una lista nueva llamada «Mi lista».</p>
        )}
        <div className="flex justify-between text-xs font-semibold text-muted">
          <button type="button" onClick={() => setChecked(checked.map(() => true))}>Marcar todo</button>
          <button type="button" onClick={() => setChecked(checked.map(() => false))}>Desmarcar todo</button>
        </div>
        <ul className="space-y-1">
          {items?.map((it, i) => (
            <li key={i} className="rounded-xl px-2 py-1.5 hover:bg-surface-2">
              <Checkbox
                checked={!!checked[i]}
                onChange={(v) => setChecked(checked.map((c, j) => (j === i ? v : c)))}
                label={
                  <span>
                    {it.name}
                    {it.quantity ? <span className="text-muted"> · {+it.quantity.toFixed(2)} {it.unit ?? ''}</span> : null}
                    {it.hint && <span className="block text-xs text-muted">{it.hint}</span>}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
