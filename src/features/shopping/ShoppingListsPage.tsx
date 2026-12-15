import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { Archive, ArchiveRestore, Copy, History, Pencil, Plus, ShoppingBasket, Star, Trash2, RotateCcw } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader, Stagger, staggerItem } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/Progress';
import { Menu } from '@/components/ui/Menu';
import { SearchInput } from '@/components/ui/SearchInput';
import { toast } from '@/components/ui/Toast';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, duplicate, setField } from '@/components/shared/actions';
import { shoppingListDef } from './def';
import { addToList, ensureDefaultList } from './service';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatMoney } from '@/utils/money';
import { formatDate, relativeFromNow } from '@/utils/dates';
import { matches } from '@/utils/text';
import { cn } from '@/utils/cn';
import type { ShoppingItem, ShoppingList } from '@/types/entities';

type Tab = 'lists' | 'frequent' | 'history';

export default function ShoppingListsPage() {
  const meta = MODULE_BY_KEY.shopping;
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('lists');
  const [showArchived, setShowArchived] = useState(false);
  const lists = useLiveQuery(() => db.shoppingLists.orderBy('updatedAt').reverse().toArray(), []);
  const items = useLiveQuery(() => db.shoppingItems.toArray(), []);

  const stats = (l: ShoppingList) => {
    const own = items?.filter((i) => i.listId === l.id) ?? [];
    const bought = own.filter((i) => i.bought).length;
    return { total: own.length, bought, pct: own.length ? (bought / own.length) * 100 : 0, est: own.reduce((a, i) => a + (i.estimatedPrice ?? 0) * (i.quantity ?? 1), 0) };
  };

  const active = lists?.filter((l) => l.status === 'active') ?? [];
  const others = lists?.filter((l) => l.status !== 'active') ?? [];

  const card = (l: ShoppingList) => {
    const s = stats(l);
    return (
      <motion.div key={l.id} variants={staggerItem} layout>
        <Link to={`/compra/${l.id}`} className={cn('card group relative block p-4 transition-shadow hover:shadow-lift', l.status !== 'active' && 'opacity-75')}>
          <div className="flex items-start gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-2xl" style={{ background: `color-mix(in oklab, ${l.color ?? meta.color} 18%, transparent)` }}>
              {l.icon ?? '🛒'}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[16px] font-bold">{l.name}</h3>
              <p className="text-[13px] text-muted">
                {s.total ? `${s.bought} de ${s.total} productos` : 'Lista vacía'}
                {l.date ? ` · ${formatDate(l.date, 'relative')}` : ''}
              </p>
            </div>
            <div onClick={(e) => e.preventDefault()}>
              <Menu
                items={[
                  { label: 'Editar lista', icon: Pencil, onSelect: () => openForm(shoppingListDef, l) },
                  { label: 'Duplicar lista', icon: Copy, onSelect: () => duplicate('shoppingLists', l.id, { status: 'active' }) },
                  l.status === 'active'
                    ? { label: 'Archivar', icon: Archive, onSelect: () => setField('shoppingLists', l.id, { status: 'archived' }) }
                    : { label: 'Reactivar', icon: ArchiveRestore, onSelect: () => setField('shoppingLists', l.id, { status: 'active' }) },
                  'divider',
                  { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('shoppingLists', [l.id]) },
                ]}
              />
            </div>
          </div>
          <ProgressBar value={s.pct} color={l.color ?? meta.color} height={6} className="mt-4" />
          <div className="mt-2 flex justify-between text-xs text-muted">
            <span>{Math.round(s.pct)}% completado</span>
            {s.est > 0 && <span className="tabular">≈ {formatMoney(s.est)}</span>}
          </div>
        </Link>
      </motion.div>
    );
  };

  return (
    <Page>
      <PageHeader
        title="Lista de compra"
        subtitle="Listas, productos frecuentes e historial"
        icon={meta.icon}
        color={meta.color}
        actions={<Button variant="primary" icon={Plus} onClick={() => openForm(shoppingListDef, undefined, (id) => nav(`/compra/${id}`))}>Nueva lista</Button>}
      />
      <Segmented<Tab> value={tab} onChange={setTab} className="mb-5" options={[{ value: 'lists', label: 'Listas' }, { value: 'frequent', label: 'Frecuentes' }, { value: 'history', label: 'Historial' }]} />

      {tab === 'lists' &&
        (lists?.length === 0 ? (
          <EmptyState icon={ShoppingBasket} color={meta.color} title="Crea tu primera lista" description="Organiza la compra por listas: semanal, farmacia, fiesta… Sin límite." action={<Button variant="primary" icon={Plus} onClick={() => openForm(shoppingListDef, undefined, (id) => nav(`/compra/${id}`))}>Nueva lista</Button>} />
        ) : (
          <>
            <Stagger className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{active.map(card)}</Stagger>
            {active.length === 0 && <p className="py-6 text-center text-sm text-muted">No tienes listas activas.</p>}
            {others.length > 0 && (
              <div className="mt-8">
                <button type="button" onClick={() => setShowArchived((s) => !s)} className="mb-3 flex items-center gap-2 text-sm font-bold text-muted">
                  <Archive size={16} /> Completadas y archivadas ({others.length})
                </button>
                {showArchived && <Stagger className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{others.map(card)}</Stagger>}
              </div>
            )}
          </>
        ))}
      {tab === 'frequent' && <FrequentProducts />}
      {tab === 'history' && <PurchaseHistory items={items} lists={lists} />}
    </Page>
  );
}

function FrequentProducts() {
  const [q, setQ] = useState('');
  const products = useLiveQuery(() => db.frequentProducts.orderBy('uses').reverse().toArray(), []);
  if (products?.length === 0) return <EmptyState icon={Star} title="Aún no hay productos frecuentes" description="Cada producto que añadas se recordará aquí para reutilizarlo en un toque." />;
  const list = (products ?? []).filter((p) => matches(q, p.name, p.category)).sort((a, b) => (b.favorite ?? 0) - (a.favorite ?? 0));
  return (
    <div>
      <SearchInput value={q} onChange={setQ} placeholder="Buscar productos…" className="mb-3" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {list.map((p) => (
          <div key={p.id} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-2.5 pl-3">
            <button type="button" aria-label="Favorito" onClick={() => db.frequentProducts.update(p.id, { favorite: p.favorite ? 0 : 1 })} className="p-1">
              <Star size={18} className={p.favorite ? 'fill-warning text-warning' : 'text-line-strong'} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{p.name}</p>
              <p className="text-xs text-muted">
                {p.category ?? 'Sin categoría'} · usado {p.uses} {p.uses === 1 ? 'vez' : 'veces'}
                {p.lastPrice ? ` · ${formatMoney(p.lastPrice)}` : ''}
              </p>
            </div>
            <Button
              size="sm"
              variant="soft"
              icon={Plus}
              onClick={async () => {
                const listId = await ensureDefaultList();
                await addToList(listId, { name: p.name, category: p.category, unit: p.unit });
                toast.success(`${p.name} añadido a la lista`);
              }}
            >
              Añadir
            </Button>
            <Menu items={[{ label: 'Olvidar producto', icon: Trash2, danger: true, onSelect: () => db.frequentProducts.delete(p.id) }]} />
          </div>
        ))}
      </div>
    </div>
  );
}

function PurchaseHistory({ items, lists }: { items?: ShoppingItem[]; lists?: ShoppingList[] }) {
  const bought = (items ?? []).filter((i) => i.bought && i.boughtAt).sort((a, b) => b.boughtAt!.localeCompare(a.boughtAt!));
  if (!bought.length) return <EmptyState icon={History} title="Sin compras registradas" description="Los productos que marques como comprados aparecerán aquí, agrupados por día." />;
  const byDay = new Map<string, ShoppingItem[]>();
  for (const i of bought) byDay.set(i.boughtAt!.slice(0, 10), [...(byDay.get(i.boughtAt!.slice(0, 10)) ?? []), i]);
  const listName = (id: string) => lists?.find((l) => l.id === id)?.name;
  return (
    <div className="space-y-5">
      {[...byDay.entries()].slice(0, 60).map(([day, list]) => {
        const total = list.reduce((a, i) => a + (i.realPrice ?? i.estimatedPrice ?? 0) * (i.realPrice ? 1 : (i.quantity ?? 1)), 0);
        return (
          <section key={day}>
            <div className="mb-2 flex items-baseline justify-between px-1">
              <h3 className="text-sm font-bold">{formatDate(day, 'long')}</h3>
              {total > 0 && <span className="text-xs font-semibold text-muted tabular">{formatMoney(total)}</span>}
            </div>
            <div className="card divide-y divide-line">
              {list.map((i) => (
                <div key={i.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {i.name} {i.quantity && i.quantity !== 1 ? <span className="text-muted">×{i.quantity}</span> : null}
                    </p>
                    <p className="text-xs text-muted">
                      {listName(i.listId)} · {relativeFromNow(i.boughtAt!)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={RotateCcw}
                    onClick={async () => {
                      const listId = await ensureDefaultList();
                      await addToList(listId, { name: i.name, category: i.category, unit: i.unit, quantity: i.quantity });
                      toast.success('Añadido de nuevo');
                    }}
                  >
                    Recuperar
                  </Button>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
