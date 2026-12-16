import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { Star, StarOff } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader, Stagger, staggerItem } from '@/components/layout/Page';
import { Segmented, Select } from '@/components/ui/Field';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { IconTile } from '@/components/shared/EntityList';
import { toggleFavorite } from '@/components/shared/actions';
import { toggleGlobalFavorite, LEGACY_FAVORITE_TABLES } from '@/services/system/favorites';
import { resolveRecords, type ResolvedRecord } from '@/services/system/resolve';
import { MODULE_BY_KEY, MODULE_BY_TABLE } from '@/constants/modules';
import { matches } from '@/utils/text';

type FavRow = ResolvedRecord & { legacy: boolean; addedAt: string };

export default function FavoritesPage() {
  const meta = MODULE_BY_KEY.favorites;
  const [q, setQ] = useState('');
  const [table, setTable] = useState('');
  const [sort, setSort] = useState<'recent' | 'name' | 'module'>('module');
  const rows = useLiveQuery(async (): Promise<FavRow[]> => {
    const favs = await db.favorites.toArray();
    const resolved = await resolveRecords(favs);
    const out: FavRow[] = resolved.map((r) => ({ ...r, legacy: false, addedAt: favs.find((f) => f.recordId === r.id)?.createdAt ?? '' }));
    // Módulos que ya tenían «favorito» propio: se muestran sin duplicar referencias.
    for (const t of LEGACY_FAVORITE_TABLES) {
      const recs = await db.table(t).filter((r: Record<string, unknown>) => !!r.favorite).toArray();
      const res = await resolveRecords(recs.map((r: Record<string, unknown>) => ({ table: t, recordId: r.id as string })));
      out.push(...res.map((r) => ({ ...r, legacy: true, addedAt: String(r.rec.updatedAt ?? '') })));
    }
    return out;
  }, []);

  const tables = useMemo(() => [...new Set((rows ?? []).map((r) => r.table))], [rows]);
  const visible = (rows ?? [])
    .filter((r) => (!table || r.table === table) && matches(q, r.title, r.subtitle, r.moduleLabel))
    .sort((a, b) => (sort === 'recent' ? b.addedAt.localeCompare(a.addedAt) : sort === 'name' ? a.title.localeCompare(b.title) : a.moduleLabel.localeCompare(b.moduleLabel) || a.title.localeCompare(b.title)));
  const groups = sort === 'module' ? [...new Set(visible.map((r) => r.moduleLabel))] : [''];

  const remove = (r: FavRow) => (r.legacy ? toggleFavorite(r.table, r.id, 1) : toggleGlobalFavorite(r.table, r.id));

  return (
    <Page>
      <PageHeader title="Favoritos" subtitle="Accesos directos a lo que más usas, de cualquier módulo" icon={meta.icon} color={meta.color} />
      {!rows ? (
        <ListSkeleton />
      ) : !rows.length ? (
        <EmptyState icon={Star} title="Aún no tienes favoritos" description="En el menú (⋯) de cualquier tarea, nota, viaje, proyecto o documento elige «Añadir a favoritos»." color={meta.color} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Buscar en favoritos…" className="min-w-[180px] flex-1" />
            <Select aria-label="Módulo" value={table} onChange={(e) => setTable(e.target.value)} placeholder="Todos" options={tables.map((t) => ({ value: t, label: MODULE_BY_TABLE[t]?.label ?? t }))} className="h-10 w-auto text-sm" />
            <Segmented size="sm" value={sort} onChange={setSort} options={[{ value: 'module', label: 'Módulo' }, { value: 'recent', label: 'Recientes' }, { value: 'name', label: 'A-Z' }]} />
          </div>
          <Stagger className="space-y-6">
            {groups.map((g) => (
              <motion.section key={g || 'all'} variants={staggerItem}>
                {g && <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">{g}</h2>}
                <div className="grid gap-2 sm:grid-cols-2">
                  {visible.filter((r) => !g || r.moduleLabel === g).map((r) => {
                    const m = MODULE_BY_TABLE[r.table];
                    return (
                      <div key={`${r.table}:${r.id}`} className="card flex items-center gap-3 p-3">
                        <Link to={r.link ?? '#'} className="flex min-w-0 flex-1 items-center gap-3">
                          {m ? <IconTile icon={m.icon} color={m.color} size={40} /> : <IconTile icon={Star} size={40} />}
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{r.title}</span>
                            <span className="block truncate text-xs text-muted">{[r.moduleLabel, r.subtitle].filter(Boolean).join(' · ')}</span>
                          </span>
                        </Link>
                        <button type="button" aria-label="Quitar de favoritos" onClick={() => remove(r)} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink">
                          <StarOff size={17} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </motion.section>
            ))}
          </Stagger>
        </>
      )}
    </Page>
  );
}
