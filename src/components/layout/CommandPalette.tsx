import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { create } from 'zustand';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, CornerDownLeft, Search, X } from 'lucide-react';
import { globalSearch, type SearchGroup } from '@/services/search';
import { MODULES } from '@/constants/modules';
import { usePrefs } from '@/hooks/usePrefs';
import { matches } from '@/utils/text';
import { cn } from '@/utils/cn';

export const useSearchPalette = create<{ open: boolean; set: (v: boolean) => void }>((set) => ({ open: false, set: (open) => set({ open }) }));

/** Buscador global (Ctrl/Cmd + K): busca en todos los módulos y navega al registro. */
export function CommandPalette() {
  const { open, set } = useSearchPalette();
  const [q, setQ] = useState('');
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [index, setIndex] = useState(0);
  const nav = useNavigate();
  const recents = usePrefs((s) => s.recentSearches);
  const setPrefs = usePrefs((s) => s.set);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        set(!useSearchPalette.getState().open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [set]);

  useEffect(() => {
    if (!open) {
      setQ('');
      setGroups([]);
    }
  }, [open]);

  useEffect(() => {
    let cancel = false;
    const t = setTimeout(async () => {
      const res = q.trim() ? await globalSearch(q) : [];
      if (!cancel) {
        setGroups(res);
        setIndex(0);
      }
    }, 90);
    return () => {
      cancel = true;
      clearTimeout(t);
    };
  }, [q]);

  const modules = useMemo(() => (q.trim() ? MODULES.filter((m) => matches(q, m.label)).slice(0, 4) : []), [q]);
  const flat = useMemo(
    () => [...modules.map((m) => ({ key: `m:${m.key}`, link: m.path, title: m.label, subtitle: 'Ir al módulo' })), ...groups.flatMap((g) => g.hits.map((h) => ({ key: `${g.key}:${h.id}`, link: h.link, title: h.title, subtitle: h.subtitle })))],
    [modules, groups],
  );

  const go = (link: string) => {
    if (q.trim()) setPrefs({ recentSearches: [q.trim(), ...recents.filter((r) => r !== q.trim())].slice(0, 8) });
    set(false);
    nav(link);
  };

  let i = -1;
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] flex items-start justify-center p-0 sm:p-6 sm:pt-[12vh]">
          <motion.div className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => set(false)} />
          <motion.div
            role="dialog"
            aria-label="Buscador global"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 500, damping: 38 }}
            className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-elev pt-safe shadow-lift sm:h-auto sm:max-h-[70vh] sm:max-w-xl sm:rounded-3xl sm:border sm:border-line sm:pt-0"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={20} className="text-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') set(false);
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setIndex((x) => Math.min(flat.length - 1, x + 1));
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setIndex((x) => Math.max(0, x - 1));
                  }
                  if (e.key === 'Enter' && flat[index]) go(flat[index].link);
                }}
                placeholder="Buscar tareas, notas, viajes, recetas…"
                className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
              />
              <button type="button" onClick={() => set(false)} aria-label="Cerrar" className="rounded-lg p-1.5 text-muted hover:bg-surface-2">
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {!q.trim() && (
                <div className="p-2">
                  {recents.length > 0 ? (
                    <>
                      <div className="mb-1 flex items-center justify-between px-2">
                        <p className="text-xs font-bold tracking-wider text-muted uppercase">Búsquedas recientes</p>
                        <button type="button" className="text-xs font-semibold text-accent-ink" onClick={() => setPrefs({ recentSearches: [] })}>
                          Borrar
                        </button>
                      </div>
                      {recents.map((r) => (
                        <button key={r} type="button" onClick={() => setQ(r)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-surface-2">
                          <Clock size={16} className="text-muted" />
                          {r}
                        </button>
                      ))}
                    </>
                  ) : (
                    <p className="px-3 py-8 text-center text-sm text-muted">Busca en todos los módulos de VITA. Todo se busca localmente en tu dispositivo.</p>
                  )}
                </div>
              )}
              {q.trim() && flat.length === 0 && (
                <div className="px-3 py-12 text-center">
                  <p className="font-semibold">Sin resultados para «{q}»</p>
                  <p className="mt-1 text-sm text-muted">Prueba con otras palabras.</p>
                </div>
              )}
              {modules.length > 0 && (
                <Group label="Módulos">
                  {modules.map((m) => {
                    i++;
                    const idx = i;
                    return <Hit key={m.key} active={index === idx} onHover={() => setIndex(idx)} onClick={() => go(m.path)} title={m.label} subtitle="Ir al módulo" icon={<m.icon size={16} style={{ color: m.color }} />} />;
                  })}
                </Group>
              )}
              {groups.map((g) => (
                <Group key={g.key} label={g.label}>
                  {g.hits.map((h) => {
                    i++;
                    const idx = i;
                    return <Hit key={h.id} active={index === idx} onHover={() => setIndex(idx)} onClick={() => go(h.link)} title={h.title} subtitle={h.subtitle} />;
                  })}
                </Group>
              ))}
            </div>
            <div className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-xs text-muted sm:flex">
              <span className="flex items-center gap-1"><kbd className="rounded bg-surface-2 px-1.5 py-0.5">↑↓</kbd> navegar</span>
              <span className="flex items-center gap-1"><kbd className="rounded bg-surface-2 px-1.5 py-0.5"><CornerDownLeft size={11} /></kbd> abrir</span>
              <span className="flex items-center gap-1"><kbd className="rounded bg-surface-2 px-1.5 py-0.5">esc</kbd> cerrar</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-2">
      <p className="px-3 pt-2 pb-1 text-xs font-bold tracking-wider text-muted uppercase">{label}</p>
      {children}
    </div>
  );
}

function Hit({ title, subtitle, onClick, active, onHover, icon }: { title: string; subtitle?: string; onClick: () => void; active: boolean; onHover: () => void; icon?: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} onMouseMove={onHover} className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors', active && 'bg-surface-2')}>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{title}</span>
        {subtitle && <span className="block truncate text-xs text-muted">{subtitle}</span>}
      </span>
    </button>
  );
}
