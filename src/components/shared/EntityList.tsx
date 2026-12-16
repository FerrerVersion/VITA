import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpDown, Bookmark, CheckCheck, Copy, Heart, LayoutGrid, List, Pencil, Plus, Star, Tag as TagIcon, Trash2, X, type LucideIcon } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { useFavoriteKeys } from '@/services/system/favorites';
import { useTags } from '@/services/system/tags';
import { setV2, useV2 } from '@/services/system/settings2';
import { openTagAssign } from './Tagging';
import { toast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Checkbox, Chip, Segmented, Select } from '@/components/ui/Field';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { Menu, useContextMenu, type MenuEntry } from '@/components/ui/Menu';
import { usePrefs } from '@/hooks/usePrefs';
import { matches } from '@/utils/text';
import { cn } from '@/utils/cn';
import type { Option } from '@/constants/options';
import type { EntityDef } from './types';
import { openForm } from './formStore';
import { deleteWithUndo, duplicate, toggleAnyFavorite, toggleFavorite } from './actions';
/** Lista vacía estable (evita recalcular memos en cada render). */
const NONE: never[] = [];

/* eslint-disable @typescript-eslint/no-explicit-any */
type Item = Record<string, any> & { id: string };

export interface FilterDef<T> {
  key: string;
  label: string;
  options: Option[];
  get: (item: T) => string | undefined | string[];
}

export interface SortDef<T> {
  key: string;
  label: string;
  fn: (a: T, b: T) => number;
}

export interface EntityListProps<T extends Item> {
  def: EntityDef;
  items: T[] | undefined;
  search: (item: T) => (string | undefined)[];
  filters?: FilterDef<T>[];
  sorts?: SortDef<T>[];
  renderRow: (item: T) => ReactNode;
  renderCard?: (item: T) => ReactNode;
  viewKey?: string;
  defaultView?: 'list' | 'grid';
  onOpen?: (item: T) => void;
  extraActions?: (item: T) => MenuEntry[];
  /** Sustituyen a las acciones por defecto (p. ej. movimientos enlazados que se editan juntos). */
  onEdit?: (item: T) => void;
  onDuplicate?: (item: T) => void;
  empty: { icon: LucideIcon; title: string; description?: string; color?: string };
  newInitial?: () => Record<string, unknown>;
  newLabel?: string;
  groupBy?: (item: T) => string;
  toolbarExtra?: ReactNode;
  gridClassName?: string;
  pageSize?: number;
  /** Acciones en lote; activa la selección múltiple. */
  bulkActions?: (ids: string[]) => { label: string; icon: LucideIcon; onSelect: () => void }[];
}

export function EntityList<T extends Item>(props: EntityListProps<T>) {
  const { def, items, search, filters = [], sorts = [], renderRow, renderCard, viewKey, defaultView = 'list', onOpen, extraActions, onEdit, onDuplicate, empty, newInitial, groupBy, toolbarExtra, gridClassName, pageSize = 60, bulkActions } = props;
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const toggleSel = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const exitSelect = () => {
    setSelecting(false);
    setSelected([]);
  };
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(sorts[0]?.key ?? '');
  const views = usePrefs((s) => s.views);
  const setView = usePrefs((s) => s.setView);
  const view = (viewKey && views[viewKey]) || defaultView;
  const [limit, setLimit] = useState(pageSize);
  const [params, setParams] = useSearchParams();
  const v2 = useV2();
  const favKeys = useFavoriteKeys();
  const allTags = useTags();
  const tagLinks = useLiveQuery(() => db.tagLinks.where('table').equals(def.table).toArray(), [def.table]) ?? NONE;
  const [tagFilter, setTagFilter] = useState('');
  const savedFilters = viewKey ? (v2.savedFilters?.[viewKey] ?? []) : [];
  const saveCurrentFilter = async () => {
    if (!viewKey) return;
    const name = window.prompt('Nombre del filtro', 'Mi filtro');
    if (!name?.trim()) return;
    const list = [...savedFilters.filter((f) => f.name !== name.trim()), { name: name.trim(), value: { query, active, sort, tagFilter } }];
    await setV2({ savedFilters: { ...(v2.savedFilters ?? {}), [viewKey]: list } });
    toast.success('Filtro guardado');
  };
  const applySaved = (v: Record<string, unknown>) => {
    setQuery(String(v.query ?? ''));
    setActive((v.active as Record<string, string>) ?? {});
    if (v.sort) setSort(String(v.sort));
    setTagFilter(String(v.tagFilter ?? ''));
  };
  const removeSaved = async (name: string) => {
    if (!viewKey) return;
    await setV2({ savedFilters: { ...(v2.savedFilters ?? {}), [viewKey]: savedFilters.filter((f) => f.name !== name) } });
  };

  const open = (item: T) => (selecting ? toggleSel(item.id) : onOpen ? onOpen(item) : openForm(def, item));

  // Abre un registro concreto desde el buscador o notificaciones (?open=id).
  useEffect(() => {
    const id = params.get('open');
    if (!id || !items) return;
    const item = items.find((i) => i.id === id);
    if (item) open(item);
    params.delete('open');
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, items]);

  const visible = useMemo(() => {
    if (!items) return undefined;
    let list = items.filter((i) => matches(query, ...search(i)));
    for (const f of filters) {
      const v = active[f.key];
      if (!v) continue;
      list = list.filter((i) => {
        const got = f.get(i);
        return Array.isArray(got) ? got.includes(v) : got === v;
      });
    }
    if (tagFilter) {
      const ids = new Set(tagLinks.filter((l) => l.tagId === tagFilter).map((l) => l.recordId));
      list = list.filter((i) => ids.has(i.id));
    }
    const s = sorts.find((x) => x.key === sort);
    if (s) list = [...list].sort(s.fn);
    return list;
  }, [items, query, active, sort, filters, sorts, search, tagFilter, tagLinks]);
  const usedTags = allTags.filter((t) => tagLinks.some((l) => l.tagId === t.id));

  const actionsFor = (item: T): MenuEntry[] => [
    { label: 'Editar', icon: Pencil, onSelect: () => (onEdit ? onEdit(item) : openForm(def, item)) },
    ...(extraActions?.(item) ?? []),
    { label: 'Duplicar', icon: Copy, onSelect: () => (onDuplicate ? onDuplicate(item) : duplicate(def.table, item.id)) },
    ...(def.favorite
      ? [{ label: item.favorite ? 'Quitar de favoritos' : 'Marcar favorito', icon: Heart, onSelect: () => toggleFavorite(def.table, item.id, item.favorite) }]
      : [{ label: favKeys.has(`${def.table}:${item.id}`) ? 'Quitar de favoritos' : 'Añadir a favoritos', icon: Star, onSelect: () => toggleAnyFavorite(def.table, item.id) }]),
    { label: 'Etiquetas…', icon: TagIcon, onSelect: () => openTagAssign(def.table, [item.id]) },
    'divider',
    { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo(def.table, [item.id]) },
  ];

  const [primary, ...secondary] = filters;
  const shown = visible?.slice(0, limit);
  const groups = useMemo(() => {
    if (!shown || !groupBy) return null;
    const map = new Map<string, T[]>();
    for (const i of shown) {
      const g = groupBy(i);
      map.set(g, [...(map.get(g) ?? []), i]);
    }
    return [...map.entries()];
  }, [shown, groupBy]);

  const renderItems = (list: T[]) =>
    view === 'grid' && renderCard ? (
      <motion.div layout className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4', gridClassName)}>
        <AnimatePresence initial={false} mode="popLayout">
          {list.map((item) => (
            <ItemShell key={item.id} actions={actionsFor(item)} onOpen={() => open(item)} variant="card" selected={selecting ? selected.includes(item.id) : undefined}>
              {renderCard(item)}
            </ItemShell>
          ))}
        </AnimatePresence>
      </motion.div>
    ) : (
      <motion.div layout className={cn('flex flex-col', v2.compactLists ? 'gap-1 [&_.row-content]:py-0' : 'gap-2')}>
        <AnimatePresence initial={false} mode="popLayout">
          {list.map((item) => (
            <ItemShell key={item.id} actions={actionsFor(item)} onOpen={() => open(item)} variant="row" selected={selecting ? selected.includes(item.id) : undefined}>
              {selecting && <Checkbox checked={selected.includes(item.id)} onChange={() => toggleSel(item.id)} />}
              {renderRow(item)}
            </ItemShell>
          ))}
        </AnimatePresence>
      </motion.div>
    );

  const hasData = !!items?.length;

  return (
    <div>
      {hasData && (
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={query} onChange={setQuery} placeholder={`Buscar en ${def.table === 'transactions' ? 'movimientos' : def.singular + 's'}…`} className="min-w-[180px] flex-1" />
            {secondary.map((f) => (
              <Select key={f.key} aria-label={f.label} value={active[f.key] ?? ''} onChange={(e) => setActive({ ...active, [f.key]: e.target.value })} placeholder={f.label} options={f.options} className="h-10 w-auto min-w-[140px] text-sm" />
            ))}
            {sorts.length > 1 && (
              <div className="relative">
                <ArrowUpDown size={15} className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted" />
                <Select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value)} options={sorts.map((s) => ({ value: s.key, label: s.label }))} className="h-10 w-auto pl-9 text-sm" />
              </div>
            )}
            {renderCard && viewKey && (
              <Segmented
                size="sm"
                value={view as 'list' | 'grid'}
                onChange={(v) => setView(viewKey, v)}
                options={[
                  { value: 'grid', label: <LayoutGrid size={15} aria-label="Tarjetas" /> },
                  { value: 'list', label: <List size={15} aria-label="Lista" /> },
                ]}
              />
            )}
            {usedTags.length > 0 && (
              <Select aria-label="Etiqueta" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} placeholder="Etiqueta" options={usedTags.map((t) => ({ value: t.id, label: `# ${t.name}` }))} className="h-10 w-auto min-w-[120px] text-sm" />
            )}
            {viewKey && (
              <Menu
                label="Filtros guardados"
                trigger={(openMenu) => (
                  <Button size="sm" variant="ghost" icon={Bookmark} onClick={openMenu} className="h-10" aria-label="Filtros guardados">
                    <span className="hidden sm:inline">Filtros</span>
                  </Button>
                )}
                items={[
                  { label: 'Guardar filtro actual', icon: Plus, onSelect: saveCurrentFilter },
                  ...(savedFilters.length ? (['divider'] as MenuEntry[]) : []),
                  ...savedFilters.map((f) => ({ label: f.name, icon: Bookmark, onSelect: () => applySaved(f.value) })),
                  ...(savedFilters.length ? (['divider'] as MenuEntry[]) : []),
                  ...savedFilters.map((f) => ({ label: `Borrar «${f.name}»`, icon: X, danger: true, onSelect: () => removeSaved(f.name) })),
                ]}
              />
            )}
            {!selecting && (
              <Button size="sm" variant="ghost" icon={CheckCheck} onClick={() => setSelecting(true)} className="h-10">
                Seleccionar
              </Button>
            )}
            {toolbarExtra}
          </div>
          <AnimatePresence>
            {selecting && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-3 py-2 text-bg">
                <button type="button" aria-label="Cancelar selección" onClick={exitSelect} className="rounded-lg p-1.5 hover:bg-white/10">
                  <X size={17} />
                </button>
                <span className="text-sm font-semibold">{selected.length} seleccionados</span>
                <button type="button" className="text-xs font-semibold underline-offset-2 hover:underline" onClick={() => setSelected(selected.length === (visible?.length ?? 0) ? [] : (visible ?? []).map((i) => i.id))}>
                  {selected.length === (visible?.length ?? 0) ? 'Ninguno' : 'Todos'}
                </button>
                <div className="flex-1" />
                {[
                  { label: 'Etiquetar', icon: TagIcon, onSelect: () => openTagAssign(def.table, selected) },
                  ...(!def.favorite ? [{ label: 'Favoritos', icon: Star, onSelect: () => selected.forEach((id) => !favKeys.has(`${def.table}:${id}`) && toggleAnyFavorite(def.table, id)) }] : []),
                  ...(bulkActions?.(selected) ?? []),
                ].map((a) => (
                  <button key={a.label} type="button" disabled={!selected.length} onClick={() => (a.onSelect(), exitSelect())} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-40">
                    <a.icon size={16} /> <span className="hidden sm:inline">{a.label}</span>
                  </button>
                ))}
                <button type="button" disabled={!selected.length} onClick={() => deleteWithUndo(def.table, selected, { onDone: exitSelect })} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-[color-mix(in_oklab,var(--danger)_70%,white)] hover:bg-white/10 disabled:opacity-40">
                  <Trash2 size={16} /> <span className="hidden sm:inline">Eliminar</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          {primary && (
            <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <Chip active={!active[primary.key]} onClick={() => setActive({ ...active, [primary.key]: '' })}>
                Todos
              </Chip>
              {primary.options.map((o) => (
                <Chip key={o.value} active={active[primary.key] === o.value} color={o.color} onClick={() => setActive({ ...active, [primary.key]: active[primary.key] === o.value ? '' : o.value })}>
                  {o.label}
                </Chip>
              ))}
            </div>
          )}
        </div>
      )}
      {!visible ? (
        <ListSkeleton />
      ) : !hasData ? (
        <EmptyState
          icon={empty.icon}
          title={empty.title}
          description={empty.description}
          color={empty.color}
          action={
            <Button variant="primary" icon={Plus} onClick={() => openForm(def, newInitial?.())}>
              {props.newLabel ?? def.newLabel}
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState compact icon={empty.icon} title="Sin resultados" description="Prueba con otra búsqueda o cambia los filtros." color={empty.color} />
      ) : groups ? (
        <div className="space-y-6">
          {groups.map(([g, list]) => (
            <section key={g}>
              <h3 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">{g}</h3>
              {renderItems(list)}
            </section>
          ))}
        </div>
      ) : (
        renderItems(shown!)
      )}
      {visible && visible.length > limit && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={() => setLimit((l) => l + pageSize)}>
            Mostrar más ({visible.length - limit})
          </Button>
        </div>
      )}
    </div>
  );
}

export function ItemShell({ children, actions, onOpen, variant, selected }: { children: ReactNode; actions: MenuEntry[]; onOpen: () => void; variant: 'row' | 'card'; selected?: boolean }) {
  const { handlers, menu } = useContextMenu(actions);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
      {...handlers}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen()}
      tabIndex={0}
      role="button"
      className={cn(
        'group relative cursor-pointer outline-none',
        selected && 'ring-2 ring-accent',
        variant === 'row' ? 'flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 pr-1.5 transition-colors hover:border-line-strong focus-visible:ring-2 focus-visible:ring-accent sm:p-3.5 sm:pr-2' : 'overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-lift focus-visible:ring-2 focus-visible:ring-accent',
      )}
    >
      {variant === 'row' ? (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
          <div onClick={(e) => e.stopPropagation()}>
            <Menu items={actions} />
          </div>
        </>
      ) : (
        <>
          {children}
          <div className="absolute top-2 right-2 rounded-xl bg-black/30 text-white opacity-100 backdrop-blur transition-opacity sm:opacity-0 sm:group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
            <Menu items={actions} className="text-white hover:bg-white/20 hover:text-white" />
          </div>
        </>
      )}
      {menu}
    </motion.div>
  );
}

/** Contenido estándar de una fila: miniatura/icono, título, subtítulo y metadatos. */
export function RowContent({ leading, title, subtitle, meta, trailing, strike }: { leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; meta?: ReactNode; trailing?: ReactNode; strike?: boolean }) {
  return (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-[15px] font-semibold text-ink', strike && 'text-muted line-through')}>{title}</p>
        {subtitle && <div className="mt-0.5 truncate text-[13px] text-muted">{subtitle}</div>}
        {meta && <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{meta}</div>}
      </div>
      {trailing && <div className="shrink-0 text-right">{trailing}</div>}
    </>
  );
}

export function IconTile({ icon: Icon, color = 'var(--accent)', size = 40 }: { icon: LucideIcon; color?: string; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-xl" style={{ width: size, height: size, background: `color-mix(in oklab, ${color} 14%, transparent)`, color: `color-mix(in oklab, ${color} 85%, var(--text))` }}>
      <Icon size={size * 0.47} strokeWidth={2} />
    </span>
  );
}
