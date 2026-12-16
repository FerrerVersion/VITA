import { useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { History } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Field, Input, Select } from '@/components/ui/Field';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { IconTile } from '@/components/shared/EntityList';
import { MODULE_BY_KEY, MODULES } from '@/constants/modules';
import { fmt } from '@/utils/dates';
import { matches } from '@/utils/text';

export const ACTIVITY_VERBS: Record<string, string> = { created: 'Creado', updated: 'Actualizado', completed: 'Completado', deleted: 'Eliminado', restored: 'Restaurado', automation: 'Automatización' };

export default function ActivityPage() {
  const meta = MODULE_BY_KEY.activity;
  const [q, setQ] = useState('');
  const [mod, setMod] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(100);
  const rows = useLiveQuery(() => db.activity.orderBy('createdAt').reverse().toArray(), []);
  const visible = (rows ?? []).filter(
    (a) => (!mod || a.module === mod) && (!action || a.action === action) && (!from || a.createdAt.slice(0, 10) >= from) && (!to || a.createdAt.slice(0, 10) <= to) && matches(q, a.title, a.detail),
  );
  const days = [...new Set(visible.slice(0, limit).map((a) => a.createdAt.slice(0, 10)))];
  const modules = [...new Set((rows ?? []).map((a) => a.module))];

  return (
    <Page>
      <PageHeader title="Actividad" subtitle="Lo que has hecho en VITA, en orden" icon={meta.icon} color={meta.color} />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar…" className="lg:col-span-2" />
        <Select aria-label="Módulo" value={mod} onChange={(e) => setMod(e.target.value)} placeholder="Todos los módulos" options={modules.map((m) => ({ value: m, label: MODULE_BY_KEY[m]?.label ?? m }))} className="h-10 text-sm" />
        <Select aria-label="Acción" value={action} onChange={(e) => setAction(e.target.value)} placeholder="Todas las acciones" options={Object.entries(ACTIVITY_VERBS).map(([value, label]) => ({ value, label }))} className="h-10 text-sm" />
        <div className="grid grid-cols-2 gap-2">
          <Field><Input type="date" aria-label="Desde" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 text-sm" /></Field>
          <Field><Input type="date" aria-label="Hasta" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 text-sm" /></Field>
        </div>
      </div>
      {!rows ? (
        <ListSkeleton />
      ) : !visible.length ? (
        <EmptyState icon={History} title="Sin actividad" description="Aquí aparecerán las tareas completadas, gastos, viajes, entrenamientos y demás acciones." color={meta.color} />
      ) : (
        <div className="space-y-5">
          {days.map((d) => (
            <section key={d}>
              <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">{fmt(d, "EEEE d 'de' MMMM yyyy")}</h2>
              <ul className="card divide-y divide-line">
                {visible.slice(0, limit).filter((a) => a.createdAt.startsWith(d)).map((a) => {
                  const m = MODULE_BY_KEY[a.module] ?? MODULES.find((x) => x.table === a.table);
                  const body = (
                    <>
                      {m ? <IconTile icon={m.icon} color={m.color} size={34} /> : <IconTile icon={History} size={34} />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{a.title}</span>
                        <span className="block truncate text-xs text-muted">{ACTIVITY_VERBS[a.action] ?? a.action} · {m?.label ?? a.module}{a.detail ? ` · ${a.detail}` : ''}</span>
                      </span>
                      <span className="text-xs text-muted tabular">{a.createdAt.slice(11, 16)}</span>
                    </>
                  );
                  return (
                    <li key={a.id}>
                      {a.link && a.action !== 'deleted' ? <Link to={a.link} className="flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2/60">{body}</Link> : <div className="flex items-center gap-3 px-3 py-2.5">{body}</div>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {visible.length > limit && <button type="button" className="w-full rounded-xl py-3 text-sm font-semibold text-accent-ink hover:bg-surface-2" onClick={() => setLimit((l) => l + 100)}>Mostrar más</button>}
        </div>
      )}
    </Page>
  );
}
