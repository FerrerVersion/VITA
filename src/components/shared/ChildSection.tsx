import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Copy, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { MenuEntry } from '@/components/ui/Menu';
import { ItemShell } from './EntityList';
import { openForm } from './formStore';
import { deleteWithUndo, duplicate } from './actions';
import type { EntityDef } from './types';
import { cn } from '@/utils/cn';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Sección de registros hijos dentro de una página de detalle (hitos, repostajes, itinerario…). */
export function ChildSection<T extends { id: string; [k: string]: any }>({
  title, icon: Icon, def, items, renderRow, newInitial, addLabel, emptyText, extraActions, className, headerExtra,
}: {
  title?: ReactNode;
  icon?: LucideIcon;
  def: EntityDef;
  items: T[] | undefined;
  renderRow: (item: T) => ReactNode;
  newInitial?: Record<string, unknown>;
  addLabel?: string;
  emptyText?: string;
  extraActions?: (item: T) => MenuEntry[];
  className?: string;
  headerExtra?: ReactNode;
}) {
  return (
    <section className={cn('card p-4', className)}>
      {(title || newInitial) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-bold">
            {Icon && <Icon size={17} className="text-muted" />}
            {title}
            {!!items?.length && <span className="rounded-full bg-surface-2 px-2 text-xs font-semibold text-muted">{items.length}</span>}
          </h3>
          <div className="flex items-center gap-1.5">
            {headerExtra}
            {newInitial && (
              <Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(def, newInitial)}>
                {addLabel ?? 'Añadir'}
              </Button>
            )}
          </div>
        </div>
      )}
      {!items?.length ? (
        <p className="rounded-xl bg-surface-2/60 px-3 py-4 text-center text-sm text-muted">{emptyText ?? 'Aún no hay registros.'}</p>
      ) : (
        <motion.div layout className="flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const actions: MenuEntry[] = [
                { label: 'Editar', icon: Pencil, onSelect: () => openForm(def, item) },
                ...(extraActions?.(item) ?? []),
                { label: 'Duplicar', icon: Copy, onSelect: () => duplicate(def.table, item.id) },
                'divider',
                { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo(def.table, [item.id]) },
              ];
              return (
                <ItemShell key={item.id} variant="row" actions={actions} onOpen={() => openForm(def, item)}>
                  {renderRow(item)}
                </ItemShell>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </section>
  );
}
