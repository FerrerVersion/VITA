import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight, Clock, Search, X } from 'lucide-react';
import { Page, PageHeader } from '@/components/layout/Page';
import { Chip } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { IconTile } from '@/components/shared/EntityList';
import { globalSearch, SEARCH_FILTERS, SEARCH_SOURCES, type SearchGroup } from '@/services/search';
import { MODULES, MODULE_BY_TABLE } from '@/constants/modules';
import { usePrefs } from '@/hooks/usePrefs';
import { matches } from '@/utils/text';

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [only, setOnly] = useState<string[]>([]);
  const [groups, setGroups] = useState<SearchGroup[] | null>(null);
  const recents = usePrefs((s) => s.recentSearches);
  const setPrefs = usePrefs((s) => s.set);

  useEffect(() => {
    let cancel = false;
    const t = setTimeout(async () => {
      const term = q.trim();
      setParams(term ? { q: term } : {}, { replace: true });
      if (!term) return setGroups(null);
      const res = await globalSearch(term, only.length ? only : undefined, 30);
      if (!cancel) setGroups(res);
    }, 120);
    return () => {
      cancel = true;
      clearTimeout(t);
    };
  }, [q, only, setParams]);

  const remember = () => {
    const term = q.trim();
    if (term.length < 2) return;
    setPrefs({ recentSearches: [term, ...recents.filter((r) => r !== term)].slice(0, 8) });
  };
  const modules = useMemo(() => (q.trim() ? MODULES.filter((m) => matches(q, m.label)) : []), [q]);
  const total = (groups ?? []).reduce((a, g) => a + g.hits.length, 0);

  return (
    <Page>
      <PageHeader title="Buscar" subtitle="En todos tus módulos, sin salir del dispositivo" icon={Search} />
      <SearchInput value={q} onChange={setQ} placeholder="Tareas, notas, gastos, recetas, personas…" autoFocus className="mb-3" />
      <div className="-mx-1 mb-5 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-none">
        <Chip active={!only.length} onClick={() => setOnly([])}>Todo</Chip>
        {SEARCH_FILTERS.map((f) => (
          <Chip key={f.key} active={only.includes(f.key)} onClick={() => setOnly(only.includes(f.key) ? only.filter((o) => o !== f.key) : [...only, f.key])}>{f.label}</Chip>
        ))}
      </div>

      {!q.trim() ? (
        recents.length ? (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-bold text-muted">Búsquedas recientes</h2>
              <button type="button" className="text-xs font-semibold text-accent-strong" onClick={() => setPrefs({ recentSearches: [] })}>Borrar</button>
            </div>
            <ul className="card divide-y divide-line">
              {recents.map((r) => (
                <li key={r} className="flex items-center">
                  <button type="button" className="flex flex-1 items-center gap-3 px-4 py-3 text-left" onClick={() => setQ(r)}><Clock size={16} className="text-muted" /> {r}</button>
                  <button type="button" aria-label="Quitar" className="p-3 text-muted" onClick={() => setPrefs({ recentSearches: recents.filter((x) => x !== r) })}><X size={15} /></button>
                </li>
              ))}
            </ul>
          </section>
        ) : <EmptyState icon={Search} title="Busca en toda tu vida organizada" description="Escribe para encontrar tareas, productos, eventos, notas, recuerdos, movimientos, viajes, recetas, documentos y más." />
      ) : groups === null ? null : total === 0 && !modules.length ? (
        <EmptyState icon={Search} title="Sin resultados" description={`No hay coincidencias para «${q.trim()}»${only.length ? ' con los filtros seleccionados' : ''}.`} />
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-muted">{total} {total === 1 ? 'resultado' : 'resultados'}</p>
          {modules.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold text-muted">Módulos</h2>
              <div className="flex flex-wrap gap-2">
                {modules.map((m) => <Link key={m.key} to={m.path} className="card flex items-center gap-2 px-3 py-2 text-sm font-semibold hover:shadow-lift"><m.icon size={16} style={{ color: m.color }} />{m.label}</Link>)}
              </div>
            </section>
          )}
          {groups.map((g) => {
            const table = SEARCH_SOURCES.find((s) => s.key === g.key)?.table;
            const meta = table === 'shoppingItems' ? MODULE_BY_TABLE.shoppingLists : table ? MODULE_BY_TABLE[table] : undefined;
            return (
              <section key={g.key}>
                <h2 className="mb-2 text-sm font-bold text-muted">{g.label} <span className="font-medium">· {g.hits.length}</span></h2>
                <ul className="card divide-y divide-line overflow-hidden">
                  {g.hits.map((h) => (
                    <li key={h.id}>
                      <Link to={h.link} onClick={remember} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                        {meta && <IconTile icon={meta.icon} color={meta.color} size={34} />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{h.title}</span>
                          {h.subtitle && <span className="block truncate text-xs text-muted">{h.subtitle}</span>}
                        </span>
                        <ChevronRight size={16} className="text-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Page>
  );
}
