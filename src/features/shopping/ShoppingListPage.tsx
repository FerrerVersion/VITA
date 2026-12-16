import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { Archive, CheckCheck, ChevronDown, Copy, History, ListChecks, Pencil, Plus, ShoppingBasket, Trash2, X, ArrowRightLeft, CircleCheck, Receipt } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { CheckCircle, Checkbox, Select } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/Progress';
import { Menu, useContextMenu } from '@/components/ui/Menu';
import { Modal } from '@/components/ui/Modal';
import { SearchInput } from '@/components/ui/SearchInput';
import { BlobImage } from '@/components/ui/Media';
import { toast } from '@/components/ui/Toast';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, duplicate, setField } from '@/components/shared/actions';
import { shoppingItemDef, shoppingListDef } from './def';
import { expenseDef } from '@/features/finances/def';
import { addToList, setBought } from './service';
import { removeRecords, restoreSnapshot } from '@/database/repositories/base';
import { formatMoney } from '@/utils/money';
import { matches, normalize } from '@/utils/text';
import { PRIORITY_RANK, SHOPPING_CATEGORIES } from '@/constants/options';
import { cn } from '@/utils/cn';
import { nowISO } from '@/utils/id';
import type { ShoppingItem } from '@/types/entities';

/** Interpreta "2 kg tomates" o "leche x3" para añadir rápido. */
function parseQuick(text: string): { name: string; quantity?: number; unit?: string } {
  const t = text.trim();
  const m = t.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|ud|uds|paquetes?|botellas?|latas?|cajas?)?\s+(.+)$/i);
  if (m) return { quantity: Number(m[1].replace(',', '.')), unit: m[2]?.toLowerCase().replace(/^l$/, 'L').replace(/^uds$/, 'ud'), name: m[3] };
  const x = t.match(/^(.+?)\s*x\s*(\d+)$/i);
  if (x) return { name: x[1], quantity: Number(x[2]) };
  return { name: t };
}

export default function ShoppingListPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const list = useLiveQuery(() => db.shoppingLists.get(id), [id]);
  const items = useLiveQuery(() => db.shoppingItems.where('listId').equals(id).toArray(), [id]);
  const frequentRaw = useLiveQuery(() => db.frequentProducts.orderBy('uses').reverse().limit(40).toArray(), []);
  const frequent = useMemo(() => frequentRaw ?? [], [frequentRaw]);
  const otherLists = useLiveQuery(() => db.shoppingLists.where('status').equals('active').toArray(), []) ?? [];
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState(true);
  const [sort, setSort] = useState<'category' | 'name' | 'priority' | 'added'>('category');
  const [showBought, setShowBought] = useState(true);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [recoverOpen, setRecoverOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    const n = normalize(text);
    if (!n) return [];
    const pendingNames = new Set(items?.filter((i) => !i.bought).map((i) => normalize(i.name)));
    return frequent.filter((f) => f.nameKey.includes(n) && !pendingNames.has(f.nameKey)).slice(0, 5);
  }, [text, frequent, items]);

  const quickChips = useMemo(() => {
    const pendingNames = new Set(items?.filter((i) => !i.bought).map((i) => normalize(i.name)));
    return frequent.filter((f) => !pendingNames.has(f.nameKey)).sort((a, b) => (b.favorite ?? 0) - (a.favorite ?? 0) || b.uses - a.uses).slice(0, 10);
  }, [frequent, items]);

  if (list === undefined) return <Page><div className="h-40" /></Page>;
  if (list === null || !list)
    return (
      <Page>
        <EmptyState icon={ShoppingBasket} title="Lista no encontrada" description="Puede que se haya eliminado." action={<Button onClick={() => nav('/compra')}>Volver a las listas</Button>} />
      </Page>
    );

  const add = async (name: string, extra: Partial<ShoppingItem> = {}) => {
    const parsed = parseQuick(name);
    if (!parsed.name.trim()) return;
    // Se vacía el campo antes de guardar para que lo siguiente que se escriba no se mezcle.
    setText('');
    inputRef.current?.focus();
    await addToList(id, { ...parsed, ...extra });
  };

  const all = items ?? [];
  const filtered = all.filter((i) => matches(q, i.name, i.category, i.notes));
  const sorter = (a: ShoppingItem, b: ShoppingItem) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'priority') return PRIORITY_RANK[b.priority ?? 'medium'] - PRIORITY_RANK[a.priority ?? 'medium'];
    if (sort === 'added') return b.createdAt.localeCompare(a.createdAt);
    const ca = SHOPPING_CATEGORIES.indexOf(a.category ?? 'Otros');
    const cb = SHOPPING_CATEGORIES.indexOf(b.category ?? 'Otros');
    return (ca === -1 ? 99 : ca) - (cb === -1 ? 99 : cb) || a.name.localeCompare(b.name);
  };
  const pending = filtered.filter((i) => !i.bought).sort(sorter);
  const bought = filtered.filter((i) => i.bought).sort((a, b) => (b.boughtAt ?? '').localeCompare(a.boughtAt ?? ''));
  const total = all.length;
  const boughtCount = all.filter((i) => i.bought).length;
  const est = all.reduce((a, i) => a + (i.estimatedPrice ?? 0) * (i.quantity ?? 1), 0);
  const real = all.reduce((a, i) => a + (i.realPrice ?? 0), 0);

  const groups = new Map<string, ShoppingItem[]>();
  for (const i of pending) {
    const g = group ? (i.category ?? 'Otros') : '';
    groups.set(g, [...(groups.get(g) ?? []), i]);
  }

  const toggleSel = (itemId: string) => setSelected((s) => (s.includes(itemId) ? s.filter((x) => x !== itemId) : [...s, itemId]));

  return (
    <Page className="max-w-3xl">
      <PageHeader
        back="/compra"
        title={<span className="flex items-center gap-2"><span>{list.icon}</span>{list.name}</span>}
        subtitle={list.description || (total ? `${boughtCount} de ${total} comprados` : 'Añade tu primer producto')}
        actions={
          <Menu
            items={[
              { label: 'Editar lista', icon: Pencil, onSelect: () => openForm(shoppingListDef, list) },
              { label: 'Seleccionar varios', icon: ListChecks, onSelect: () => setSelecting(true) },
              { label: 'Recuperar productos anteriores', icon: History, onSelect: () => setRecoverOpen(true) },
              { label: 'Duplicar lista', icon: Copy, onSelect: async () => { const nid = await duplicate('shoppingLists', list.id, { status: 'active' }); if (nid) nav(`/compra/${nid}`); } },
              { label: 'Marcar lista como completada', icon: CircleCheck, onSelect: () => setField('shoppingLists', list.id, { status: 'completed' }).then(() => toast.success('Lista completada')) },
              {
                label: 'Registrar gasto de la compra', icon: Receipt, onSelect: () => {
                  const bought = all.filter((i) => i.bought);
                  const amount = (bought.length ? bought : all).reduce((a, i) => a + (i.realPrice ?? (i.estimatedPrice ?? 0) * (i.quantity ?? 1)), 0);
                  openForm(expenseDef, { title: `Compra · ${list.name}`, category: 'Alimentación', amount: amount || undefined, notes: bought.length ? `${bought.length} productos comprados` : undefined });
                },
              },
              { label: 'Archivar lista', icon: Archive, onSelect: () => setField('shoppingLists', list.id, { status: 'archived' }).then(() => nav('/compra')) },
              'divider',
              {
                label: 'Eliminar comprados', icon: Trash2, danger: true, disabled: !boughtCount, onSelect: async () => {
                  const snap = await removeRecords('shoppingItems', all.filter((i) => i.bought).map((i) => i.id));
                  toast.success('Productos comprados eliminados', { label: 'Deshacer', onClick: () => restoreSnapshot(snap) });
                },
              },
              { label: 'Eliminar lista', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('shoppingLists', [list.id], { onDone: () => nav('/compra') }) },
            ]}
          />
        }
      />

      {/* Resumen */}
      {total > 0 && (
        <div className="card mb-4 p-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-3xl font-bold tracking-tight tabular">{Math.round((boughtCount / total) * 100)}%</p>
              <p className="text-xs text-muted">
                {total} productos · {boughtCount} comprados · {total - boughtCount} pendientes
              </p>
            </div>
            <div className="text-right text-xs text-muted">
              {est > 0 && <p>Estimado <span className="font-bold text-ink tabular">{formatMoney(est)}</span></p>}
              {real > 0 && <p>Real <span className="font-bold text-ink tabular">{formatMoney(real)}</span></p>}
            </div>
          </div>
          <ProgressBar value={(boughtCount / total) * 100} color="var(--success)" className="mt-3" />
        </div>
      )}

      {/* Añadir rápido */}
      <div className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-20 -mx-4 mb-3 bg-bg/90 px-4 py-2 backdrop-blur lg:top-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add(text);
          }}
          className="relative flex gap-2"
        >
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Añadir producto… (ej. 2 kg naranjas)"
            aria-label="Añadir producto"
            className="h-12 flex-1 rounded-2xl border border-line bg-surface px-4 text-base shadow-soft outline-none focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]"
          />
          <Button type="submit" variant="primary" size="lg" icon={Plus} aria-label="Añadir" className="w-12 px-0" />
          <AnimatePresence>
            {suggestions.length > 0 && (
              <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute top-14 right-14 left-0 z-30 overflow-hidden rounded-2xl border border-line bg-elev p-1 shadow-lift">
                {suggestions.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => add(s.name, { category: s.category, unit: s.unit })} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-surface-2">
                      <span className="font-medium">{s.name}</span>
                      <span className="text-xs text-muted">{s.category}</span>
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </form>
        {quickChips.length > 0 && !text && (
          <div className="scrollbar-none -mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4">
            {quickChips.map((f) => (
              <motion.button whileTap={{ scale: 0.92 }} key={f.id} type="button" onClick={() => add(f.name, { category: f.category, unit: f.unit })} className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-[13px] font-semibold text-ink-2 hover:border-accent hover:text-accent-ink">
                <Plus size={13} /> {f.name}
              </motion.button>
            ))}
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar en la lista…" className="min-w-[160px] flex-1" />
          <Select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 w-auto text-sm" options={[{ value: 'category', label: 'Por categoría' }, { value: 'name', label: 'Nombre' }, { value: 'priority', label: 'Prioridad' }, { value: 'added', label: 'Recientes' }]} />
          <Button size="sm" variant={group ? 'soft' : 'ghost'} className="h-10" onClick={() => setGroup((g) => !g)}>
            Agrupar
          </Button>
        </div>
      )}

      {/* Barra de selección múltiple */}
      <AnimatePresence>
        {selecting && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-3 py-2 text-bg">
            <button type="button" aria-label="Cancelar" onClick={() => (setSelecting(false), setSelected([]))} className="rounded-lg p-1.5 hover:bg-white/10"><X size={17} /></button>
            <span className="text-sm font-semibold">{selected.length} seleccionados</span>
            <div className="flex-1" />
            <button type="button" disabled={!selected.length} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-40" onClick={async () => { await db.shoppingItems.where('id').anyOf(selected).modify({ bought: 1, boughtAt: nowISO(), updatedAt: nowISO() }); setSelected([]); setSelecting(false); }}>
              <CheckCheck size={16} /> Comprados
            </button>
            {otherLists.filter((l) => l.id !== id).length > 0 && (
              <Menu
                trigger={(open) => (
                  <button type="button" disabled={!selected.length} onClick={open} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-40">
                    <ArrowRightLeft size={16} /> Mover
                  </button>
                )}
                items={otherLists.filter((l) => l.id !== id).map((l) => ({ label: `${l.icon ?? ''} ${l.name}`, onSelect: async () => { await db.shoppingItems.where('id').anyOf(selected).modify({ listId: l.id, updatedAt: nowISO() }); toast.success(`Movidos a ${l.name}`); setSelected([]); setSelecting(false); } }))}
              />
            )}
            <button type="button" disabled={!selected.length} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-[color-mix(in_oklab,var(--danger)_70%,white)] hover:bg-white/10 disabled:opacity-40" onClick={() => deleteWithUndo('shoppingItems', selected, { onDone: () => (setSelected([]), setSelecting(false)) })}>
              <Trash2 size={16} /> Eliminar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {total === 0 ? (
        <EmptyState icon={ShoppingBasket} color="#6E9E7A" title="Lista vacía" description="Escribe arriba para añadir productos. VITA recordará los que uses a menudo." action={<Button variant="secondary" icon={History} onClick={() => setRecoverOpen(true)}>Recuperar de compras anteriores</Button>} />
      ) : (
        <div className="space-y-5">
          {pending.length === 0 && bought.length > 0 && !q && (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-2xl bg-[color-mix(in_oklab,var(--success)_12%,transparent)] p-5 text-center">
              <p className="text-2xl">🎉</p>
              <p className="mt-1 font-bold">¡Todo comprado!</p>
              <p className="text-sm text-muted">Puedes completar o archivar la lista desde el menú.</p>
            </motion.div>
          )}
          {[...groups.entries()].map(([g, list2]) => (
            <section key={g || 'all'}>
              {g && <h3 className="mb-1.5 px-1 text-xs font-bold tracking-wider text-muted uppercase">{g}</h3>}
              <motion.ul layout className="card divide-y divide-line overflow-hidden">
                <AnimatePresence initial={false}>
                  {list2.map((i) => (
                    <ItemRow key={i.id} item={i} selecting={selecting} selected={selected.includes(i.id)} onToggleSel={() => toggleSel(i.id)} />
                  ))}
                </AnimatePresence>
              </motion.ul>
            </section>
          ))}
          {bought.length > 0 && (
            <section>
              <button type="button" onClick={() => setShowBought((s) => !s)} className="mb-1.5 flex w-full items-center gap-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">
                Comprados ({bought.length})
                <motion.span animate={{ rotate: showBought ? 0 : -90 }}><ChevronDown size={14} /></motion.span>
              </button>
              <AnimatePresence initial={false}>
                {showBought && (
                  <motion.ul layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="card divide-y divide-line overflow-hidden">
                    <AnimatePresence initial={false}>
                      {bought.map((i) => (
                        <ItemRow key={i.id} item={i} selecting={selecting} selected={selected.includes(i.id)} onToggleSel={() => toggleSel(i.id)} />
                      ))}
                    </AnimatePresence>
                  </motion.ul>
                )}
              </AnimatePresence>
            </section>
          )}
        </div>
      )}
      <RecoverModal open={recoverOpen} onClose={() => setRecoverOpen(false)} listId={id} />
    </Page>
  );
}

function ItemRow({ item, selecting, selected, onToggleSel }: { item: ShoppingItem; selecting: boolean; selected: boolean; onToggleSel: () => void }) {
  const done = !!item.bought;
  const { handlers, menu } = useContextMenu([
    { label: 'Editar', icon: Pencil, onSelect: () => openForm(shoppingItemDef, item) },
    { label: 'Duplicar', icon: Copy, onSelect: () => duplicate('shoppingItems', item.id, { name: item.name, bought: 0 }) },
    'divider',
    { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('shoppingItems', [item.id], { skipConfirm: true }) },
  ]);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
      {...handlers}
      className={cn('flex cursor-pointer items-center gap-3 px-3.5 py-3 transition-colors hover:bg-surface-2', done && 'bg-surface-2/40', selected && 'bg-accent-soft')}
      onClick={() => (selecting ? onToggleSel() : openForm(shoppingItemDef, item))}
    >
      {selecting ? (
        <Checkbox checked={selected} onChange={onToggleSel} />
      ) : (
        <CheckCircle
          checked={done}
          size={28}
          color="var(--success)"
          label={done ? `Desmarcar ${item.name}` : `Marcar ${item.name} como comprado`}
          onChange={(v) => {
            navigator.vibrate?.(10);
            setBought(item, v);
          }}
        />
      )}
      {item.photoIds?.[0] && <BlobImage id={item.photoIds[0]} className="size-10 shrink-0 rounded-lg" />}
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-[16px] font-medium transition-colors', done && 'text-muted line-through')}>{item.name}</p>
        {(item.notes || item.description) && <p className="truncate text-xs text-muted">{item.description || item.notes}</p>}
      </div>
      {(item.quantity !== undefined && item.quantity !== 1) || item.unit ? (
        <span className="shrink-0 rounded-lg bg-surface-2 px-2 py-0.5 text-[13px] font-semibold text-ink-2 tabular">
          {item.quantity ?? 1} {item.unit && item.unit !== 'ud' ? item.unit : ''}
        </span>
      ) : null}
      {(item.realPrice || item.estimatedPrice) && <span className="shrink-0 text-[13px] text-muted tabular">{formatMoney(item.realPrice ?? (item.estimatedPrice ?? 0) * (item.quantity ?? 1))}</span>}
      {item.priority === 'urgent' || item.priority === 'high' ? <span className="size-2 shrink-0 rounded-full bg-warning" title="Prioridad alta" /> : null}
      {menu}
    </motion.li>
  );
}

/** Recupera productos de compras anteriores (otras listas e historial). */
function RecoverModal({ open, onClose, listId }: { open: boolean; onClose: () => void; listId: string }) {
  const [picked, setPicked] = useState<string[]>([]);
  const previous = useLiveQuery(async () => {
    const all = await db.shoppingItems.where('bought').equals(1).toArray();
    const seen = new Map<string, ShoppingItem>();
    for (const i of all.sort((a, b) => (b.boughtAt ?? '').localeCompare(a.boughtAt ?? ''))) if (!seen.has(normalize(i.name))) seen.set(normalize(i.name), i);
    return [...seen.values()];
  }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Recuperar productos"
      description="Productos que has comprado antes"
      footer={
        <Button
          variant="primary"
          disabled={!picked.length}
          onClick={async () => {
            for (const p of previous?.filter((x) => picked.includes(x.id)) ?? []) await addToList(listId, { name: p.name, category: p.category, unit: p.unit, quantity: p.quantity, estimatedPrice: p.realPrice ?? p.estimatedPrice });
            toast.success(`${picked.length} productos añadidos`);
            setPicked([]);
            onClose();
          }}
        >
          Añadir {picked.length || ''}
        </Button>
      }
    >
      {!previous?.length ? (
        <EmptyState compact icon={History} title="Aún no hay compras anteriores" description="Cuando marques productos como comprados podrás recuperarlos aquí." />
      ) : (
        <ul className="space-y-1">
          {previous.map((p) => (
            <li key={p.id} className="rounded-xl px-2 py-2 hover:bg-surface-2">
              <Checkbox checked={picked.includes(p.id)} onChange={() => setPicked((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} label={<span>{p.name} <span className="text-xs text-muted">· {p.category ?? 'Otros'}</span></span>} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
