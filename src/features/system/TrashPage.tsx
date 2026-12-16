import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArchiveRestore, Trash2, Info } from 'lucide-react';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Checkbox, Select } from '@/components/ui/Field';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { confirm } from '@/components/ui/Confirm';
import { toast } from '@/components/ui/Toast';
import { IconTile } from '@/components/shared/EntityList';
import { emptyTrash, purgeTrash, restoreFromTrash, tableLabel, trashExpiry, useTrash } from '@/services/system/trash';
import { setV2, useV2 } from '@/services/system/settings2';
import { MODULE_BY_KEY, MODULE_BY_TABLE } from '@/constants/modules';
import { formatDate, relativeFromNow } from '@/utils/dates';
import { matches } from '@/utils/text';

export const TRASH_RETENTION = [
  { value: '7', label: '7 días' },
  { value: '15', label: '15 días' },
  { value: '30', label: '30 días' },
  { value: '60', label: '60 días' },
  { value: '90', label: '90 días' },
  { value: '0', label: 'Indefinida' },
];

export default function TrashPage() {
  const meta = MODULE_BY_KEY.trash;
  const entries = useTrash();
  const v2 = useV2();
  const [table, setTable] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const tables = useMemo(() => [...new Set((entries ?? []).map((e) => e.table))], [entries]);
  const visible = (entries ?? []).filter((e) => (!table || e.table === table) && matches(q, e.title, tableLabel(e.table)));
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const restore = async (ids: string[]) => {
    const n = await restoreFromTrash(ids);
    setSel([]);
    toast.success(n === 1 ? 'Elemento restaurado' : `${n} elementos restaurados`);
  };
  const purge = async (ids: string[]) => {
    if (!(await confirm({ title: ids.length === 1 ? '¿Eliminar definitivamente?' : `¿Eliminar ${ids.length} elementos definitivamente?`, message: 'No se podrán recuperar.', confirmLabel: 'Eliminar', danger: true }))) return;
    await purgeTrash(ids);
    setSel([]);
    toast.success('Eliminado definitivamente');
  };

  return (
    <Page>
      <PageHeader
        title="Papelera"
        subtitle="Lo que eliminas se guarda aquí antes de desaparecer"
        icon={meta.icon}
        color={meta.color}
        actions={
          !!entries?.length && (
            <Button variant="secondary" icon={Trash2} onClick={async () => {
              if (!(await confirm({ title: '¿Vaciar la papelera?', message: `Se eliminarán ${entries.length} elementos para siempre.`, confirmLabel: 'Vaciar', danger: true }))) return;
              await emptyTrash();
              toast.success('Papelera vacía');
            }}>Vaciar</Button>
          )
        }
      />
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
        <Info size={18} className="shrink-0 text-muted" />
        <p className="min-w-0 flex-1 text-sm text-ink-2">
          Los elementos se conservan {v2.trashDays ? <b>{v2.trashDays} días</b> : <b>indefinidamente</b>}. La limpieza se hace mientras VITA está abierta. Al restaurar un movimiento vuelven también su transferencia o liquidación, y los saldos se recalculan.
        </p>
        <Select aria-label="Conservación" value={String(v2.trashDays)} onChange={(e) => setV2({ trashDays: Number(e.target.value) })} options={TRASH_RETENTION} className="h-10 w-auto text-sm" />
      </div>
      {!entries ? (
        <ListSkeleton />
      ) : !entries.length ? (
        <EmptyState icon={Trash2} title="La papelera está vacía" description="Cuando elimines algo, podrás recuperarlo desde aquí." color={meta.color} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Buscar en la papelera…" className="min-w-[180px] flex-1" />
            <Select aria-label="Módulo" value={table} onChange={(e) => setTable(e.target.value)} placeholder="Todos los módulos" options={tables.map((t) => ({ value: t, label: tableLabel(t) }))} className="h-10 w-auto text-sm" />
          </div>
          <AnimatePresence>
            {sel.length > 0 && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-3 py-2 text-bg">
                <span className="text-sm font-semibold">{sel.length} seleccionados</span>
                <button type="button" className="text-xs font-semibold underline" onClick={() => setSel(sel.length === visible.length ? [] : visible.map((e) => e.id))}>{sel.length === visible.length ? 'Ninguno' : 'Todos'}</button>
                <div className="flex-1" />
                <button type="button" onClick={() => restore(sel)} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-white/10"><ArchiveRestore size={16} /> Restaurar</button>
                <button type="button" onClick={() => purge(sel)} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-white/10"><Trash2 size={16} /> Eliminar</button>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.ul layout className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {visible.map((e) => {
                const m = MODULE_BY_TABLE[e.table];
                const exp = trashExpiry(e, v2.trashDays);
                const linked = Object.entries(e.snapshot).filter(([t]) => t !== e.table).reduce((a, [, rows]) => a + rows.length, 0);
                return (
                  <motion.li key={e.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -30 }} className="card flex items-center gap-3 p-3">
                    <Checkbox checked={sel.includes(e.id)} onChange={() => toggle(e.id)} />
                    {m ? <IconTile icon={m.icon} color={m.color} size={38} /> : <IconTile icon={Trash2} color="#7D877F" size={38} />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{e.title}</p>
                      <p className="truncate text-xs text-muted">
                        {tableLabel(e.table)} · eliminado {relativeFromNow(e.deletedAt)}
                        {linked ? ` · ${linked} vinculados` : ''}
                        {exp ? ` · se borra el ${formatDate(exp.toISOString().slice(0, 10))}` : ''}
                      </p>
                    </div>
                    <Button size="sm" variant="soft" icon={ArchiveRestore} onClick={() => restore([e.id])}><span className="hidden sm:inline">Restaurar</span></Button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        </>
      )}
    </Page>
  );
}
