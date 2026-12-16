import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react';
import { Check, ChevronDown, ChevronUp, Eye, EyeOff, GripVertical, LayoutDashboard, LayoutGrid, Lock, RotateCcw, type LucideIcon } from 'lucide-react';
import { Section } from './SettingsUI';
import { Button } from '@/components/ui/Button';
import { Chip, Switch } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/Toast';
import { IconTile } from '@/components/shared/EntityList';
import { HOME_SECTION_BY_KEY } from '@/constants/homeSections';
import { MODULE_BY_KEY, SECTIONS as MODULE_SECTIONS } from '@/constants/modules';
import {
  defaultLayout, hideAllHome, moveHomeSection, moveNavSlot, NAV_CANDIDATES, resetHome, resetNav, setHomeOrder, setHomeVisible, setNavOrder, setNavSlot, showAllHome, useUiLayout, setHomeAccounts,
} from '@/services/uiLayout';
import { useAccounts } from '@/components/shared/AccountPicker';
import { cn } from '@/utils/cn';

const spring = { type: 'spring', stiffness: 520, damping: 40 } as const;

/** Indicador «Guardado» que aparece un instante tras cada cambio. */
function useSavedFlash() {
  const [stamp, setStamp] = useState(0);
  useEffect(() => {
    if (!stamp) return;
    const t = setTimeout(() => setStamp(0), 1600);
    return () => clearTimeout(t);
  }, [stamp]);
  const run = async (p: Promise<unknown>) => {
    try {
      await p;
      setStamp(Date.now());
    } catch {
      toast.error('No se pudo guardar el cambio');
    }
  };
  return [stamp, run] as const;
}

function SavedPill({ stamp }: { stamp: number }) {
  return (
    <AnimatePresence>
      {stamp > 0 && (
        <motion.span
          key={stamp}
          initial={{ opacity: 0, y: -4, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={spring}
          role="status"
          className="flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--success)_16%,transparent)] px-2.5 py-1 text-xs font-semibold text-success"
        >
          <Check size={13} strokeWidth={2.6} /> Guardado
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** Lista agrupada estilo iOS: esquinas redondeadas y separadores finos. */
const groupClass = 'overflow-hidden rounded-2xl border border-line bg-surface divide-y divide-line';

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 px-1 text-xs font-semibold tracking-wide text-muted uppercase">{children}</p>;
}

function MoveButtons({ index, count, onMove, label }: { index: number; count: number; onMove: (d: number) => void; label: string }) {
  return (
    <span className="flex shrink-0 flex-col">
      <button type="button" aria-label={`Subir ${label}`} disabled={index === 0} onClick={() => onMove(-1)} className="flex h-5 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-25">
        <ChevronUp size={16} />
      </button>
      <button type="button" aria-label={`Bajar ${label}`} disabled={index === count - 1} onClick={() => onMove(1)} className="flex h-5 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-25">
        <ChevronDown size={16} />
      </button>
    </span>
  );
}

function DragHandle({ onPointerDown, label }: { onPointerDown: (e: React.PointerEvent) => void; label: string }) {
  return (
    <span
      role="button"
      tabIndex={-1}
      aria-label={`Arrastrar ${label}`}
      onPointerDown={(e) => {
        e.preventDefault();
        onPointerDown(e);
      }}
      className="flex h-9 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
    >
      <GripVertical size={17} />
    </span>
  );
}

function SectionText({ label, description }: { label: string; description: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-semibold text-ink">{label}</span>
      <span className="line-clamp-2 block text-xs text-muted">{description}</span>
    </span>
  );
}

/** Reordena una lista local mientras se arrastra y la guarda al soltar. */
function useDraggableOrder(source: string[] | undefined, save: (order: string[]) => void) {
  const [order, setOrder] = useState<string[]>(source ?? []);
  const dragging = useRef(false);
  const latest = useRef(order);
  latest.current = order;
  const key = source?.join('|');
  useEffect(() => {
    if (!dragging.current && source) setOrder(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return {
    order,
    setOrder,
    start: () => (dragging.current = true),
    end: () => {
      dragging.current = false;
      if (latest.current.join('|') !== key) save(latest.current);
    },
  };
}

// ——— Personalizar inicio ———

function VisibleRow({ k, index, count, onToggle, onMove, onDragStart, onDragEnd }: { k: string; index: number; count: number; onToggle: () => void; onMove: (d: number) => void; onDragStart: () => void; onDragEnd: () => void }) {
  const s = HOME_SECTION_BY_KEY[k];
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={k}
      dragListener={false}
      dragControls={controls}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      layout="position"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.16 } }}
      whileDrag={{ scale: 1.02, boxShadow: '0 18px 40px -12px rgb(0 0 0 / 0.28)', zIndex: 5 }}
      transition={spring}
      className="relative flex items-center gap-2 bg-surface py-2.5 pr-3 pl-1.5 sm:gap-3"
    >
      <DragHandle onPointerDown={(e) => controls.start(e)} label={s.label} />
      <IconTile icon={s.icon} color={s.color} size={34} />
      <SectionText label={s.label} description={s.description} />
      <MoveButtons index={index} count={count} onMove={onMove} label={s.label} />
      <Switch checked onChange={onToggle} ariaLabel={`Mostrar ${s.label} en Inicio`} />
    </Reorder.Item>
  );
}

/** Cuentas que aparecen en la sección «Cuenta específica» de Inicio. */
function HomeAccountsPicker({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const accounts = useAccounts();
  return (
    <div>
      <GroupLabel>Cuentas en Inicio</GroupLabel>
      <div className="flex flex-wrap gap-2 rounded-2xl border border-line p-3">
        {(accounts ?? []).map((a) => (
          <Chip key={a.id} color={a.color} active={selected.includes(a.id)} onClick={() => onChange(selected.includes(a.id) ? selected.filter((x) => x !== a.id) : [...selected, a.id])}>
            {a.icon ? `${a.icon} ` : ''}{a.name}
          </Chip>
        ))}
        {!accounts?.length && <p className="text-sm text-muted">Aún no tienes cuentas.</p>}
      </div>
      <p className="mt-1.5 px-1 text-xs text-muted">{selected.length ? 'Se mostrarán en el orden en que las elijas.' : 'Si no eliges ninguna, se muestra la cuenta por defecto.'}</p>
    </div>
  );
}

export function HomeCustomizeSection() {
  const layout = useUiLayout();
  const [stamp, run] = useSavedFlash();
  const visible = layout?.home.visible;
  const hidden = layout?.home.hidden ?? [];
  const drag = useDraggableOrder(visible, (o) => run(setHomeOrder(o)));
  const all = visible && hidden.length === 0;
  const none = visible && visible.length === 0;

  return (
    <Section
      id="inicio"
      title="Personalizar inicio"
      icon={LayoutDashboard}
      description="Elige qué secciones aparecen en Inicio y en qué orden. Los cambios se guardan automáticamente."
      actions={<SavedPill stamp={stamp} />}
    >
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" icon={Eye} disabled={!layout || all} onClick={() => run(showAllHome())}>Activar todas</Button>
        <Button size="sm" variant="secondary" icon={EyeOff} disabled={!layout || none} onClick={() => run(hideAllHome())}>Desactivar todas</Button>
        <Button size="sm" variant="ghost" icon={RotateCcw} disabled={!layout} onClick={() => run(resetHome().then(() => toast.success('Inicio restaurado')))}>Restaurar predeterminado</Button>
      </div>

      <div>
        <GroupLabel>En Inicio · {visible?.length ?? 0}</GroupLabel>
        {none ? (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-dashed border-line-strong px-4 py-5 text-center text-sm text-muted">
            Inicio solo mostrará el saludo y los accesos rápidos. Activa alguna sección de la lista inferior.
          </motion.p>
        ) : (
          <Reorder.Group axis="y" values={drag.order} onReorder={drag.setOrder} className={groupClass} aria-label="Secciones visibles en Inicio">
            <AnimatePresence initial={false}>
              {drag.order.map((k, i) =>
                HOME_SECTION_BY_KEY[k] ? (
                  <VisibleRow
                    key={k}
                    k={k}
                    index={i}
                    count={drag.order.length}
                    onToggle={() => run(setHomeVisible(k, false))}
                    onMove={(d) => run(moveHomeSection(k, d))}
                    onDragStart={drag.start}
                    onDragEnd={drag.end}
                  />
                ) : null,
              )}
            </AnimatePresence>
          </Reorder.Group>
        )}
        {(visible?.length ?? 0) > 1 && <p className="mt-1.5 px-1 text-xs text-muted">Arrastra desde <GripVertical size={12} className="inline align-[-2px]" /> o usa las flechas para cambiar el orden.</p>}
      </div>

      {visible?.includes('accountCards') && <HomeAccountsPicker selected={layout?.homeAccounts ?? []} onChange={(ids) => run(setHomeAccounts(ids))} />}

      {hidden.length > 0 && (
        <div>
          <GroupLabel>Ocultas · {hidden.length}</GroupLabel>
          <ul className={groupClass} aria-label="Secciones ocultas">
            <AnimatePresence initial={false}>
              {hidden.map((k) => {
                const s = HOME_SECTION_BY_KEY[k];
                return (
                  <motion.li key={k} layout="position" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24, transition: { duration: 0.16 } }} transition={spring} className="flex items-center gap-2 bg-surface py-2.5 pr-3 pl-3 sm:gap-3">
                    <span className="opacity-60"><IconTile icon={s.icon} color={s.color} size={34} /></span>
                    <SectionText label={s.label} description={s.description} />
                    <Switch checked={false} onChange={() => run(setHomeVisible(k, true))} ariaLabel={`Mostrar ${s.label} en Inicio`} />
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </div>
      )}
      <p className="text-xs text-muted">Ocultar una sección no borra nada: el módulo y sus datos siguen disponibles desde «Más».</p>
    </Section>
  );
}

// ——— Barra de navegación inferior ———

function NavPreview({ nav }: { nav: string[] }) {
  const items: { key: string; label: string; icon: LucideIcon }[] = [
    { key: 'dashboard', label: 'Inicio', icon: MODULE_BY_KEY.dashboard.icon },
    ...nav.map((k) => ({ key: k, label: MODULE_BY_KEY[k].short ?? MODULE_BY_KEY[k].label, icon: MODULE_BY_KEY[k].icon })),
    { key: 'more', label: 'Más', icon: LayoutGrid },
  ];
  return (
    <div aria-hidden className="mx-auto grid max-w-sm grid-cols-5 rounded-2xl border border-line bg-surface-2/60 px-1 py-2">
      {items.map((m, i) => (
        <motion.span key={m.key} layout transition={spring} className="flex min-w-0 flex-col items-center gap-1 px-0.5">
          <m.icon size={19} className={i === 0 ? 'text-accent-ink' : 'text-muted'} />
          <span className={cn('block w-full truncate text-center text-[10px] font-semibold', i === 0 ? 'text-ink' : 'text-muted')}>{m.label}</span>
        </motion.span>
      ))}
    </div>
  );
}

function FixedNavRow({ icon, label, hint }: { icon: LucideIcon; label: string; hint: string }) {
  return (
    <li className="flex items-center gap-3 bg-surface py-2.5 pr-3 pl-3">
      <IconTile icon={icon} color="var(--muted)" size={34} />
      <SectionText label={label} description={hint} />
      <Lock size={15} className="shrink-0 text-muted" aria-label="Fijo" />
    </li>
  );
}

function NavSlotRow({ k, index, onChange, onMove, onDragStart, onDragEnd }: { k: string; index: number; onChange: () => void; onMove: (d: number) => void; onDragStart: () => void; onDragEnd: () => void }) {
  const m = MODULE_BY_KEY[k];
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={k}
      dragListener={false}
      dragControls={controls}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      layout="position"
      whileDrag={{ scale: 1.02, boxShadow: '0 18px 40px -12px rgb(0 0 0 / 0.28)', zIndex: 5 }}
      transition={spring}
      className="relative flex items-center gap-2 bg-surface py-2.5 pr-3 pl-1.5 sm:gap-3"
    >
      <DragHandle onPointerDown={(e) => controls.start(e)} label={m.label} />
      <IconTile icon={m.icon} color={m.color} size={34} />
      <SectionText label={m.label} description={`Posición ${index + 2}`} />
      <MoveButtons index={index} count={3} onMove={onMove} label={m.label} />
      <Button size="sm" variant="soft" onClick={onChange}>Cambiar</Button>
    </Reorder.Item>
  );
}

export function NavigationSection() {
  const layout = useUiLayout();
  const nav = layout?.nav ?? defaultLayout().nav;
  const [stamp, run] = useSavedFlash();
  const drag = useDraggableOrder(layout?.nav, (o) => run(setNavOrder(o)));
  const [slot, setSlot] = useState<number | null>(null);

  return (
    <Section
      id="navegacion"
      title="Barra de navegación"
      icon={LayoutGrid}
      description="Barra inferior del móvil. Inicio y Más siempre están; elige los tres accesos centrales y su orden."
      actions={<SavedPill stamp={stamp} />}
    >
      <NavPreview nav={drag.order.length === 3 ? drag.order : nav} />
      <ul className={groupClass}>
        <FixedNavRow icon={MODULE_BY_KEY.dashboard.icon} label="Inicio" hint="Siempre el primero" />
        <li className="bg-surface">
          <Reorder.Group axis="y" values={drag.order} onReorder={drag.setOrder} className="divide-y divide-line" aria-label="Accesos centrales">
            {drag.order.map((k, i) => (
              <NavSlotRow key={k} k={k} index={i} onChange={() => setSlot(i)} onMove={(d) => run(moveNavSlot(i, d))} onDragStart={drag.start} onDragEnd={drag.end} />
            ))}
          </Reorder.Group>
        </li>
        <FixedNavRow icon={LayoutGrid} label="Más" hint="Siempre el último: da acceso a todos los módulos" />
      </ul>
      <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => run(resetNav().then(() => toast.success('Barra de navegación restaurada')))}>Restaurar predeterminada</Button>

      <Modal open={slot !== null} onClose={() => setSlot(null)} title={slot !== null ? `Acceso ${slot + 2} de la barra` : ''} description="Si eliges un módulo que ya está en la barra, se intercambian las posiciones.">
        <div className="space-y-4">
          {MODULE_SECTIONS.map((sec) => {
            const mods = NAV_CANDIDATES.map((k) => MODULE_BY_KEY[k]).filter((m) => m.section === sec);
            if (!mods.length) return null;
            return (
              <div key={sec}>
                <GroupLabel>{sec}</GroupLabel>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {mods.map((m) => {
                    const current = slot !== null && nav[slot] === m.key;
                    const used = nav.includes(m.key);
                    return (
                      <button
                        key={m.key}
                        type="button"
                        aria-pressed={current}
                        onClick={() => {
                          if (slot !== null) run(setNavSlot(slot, m.key));
                          setSlot(null);
                        }}
                        className={cn('flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm font-semibold transition-colors', current ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:border-line-strong hover:bg-surface-2')}
                      >
                        <IconTile icon={m.icon} color={m.color} size={28} />
                        <span className="min-w-0 flex-1 truncate">{m.short ?? m.label}</span>
                        {used && !current && <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-label="Ya en la barra" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Modal>
    </Section>
  );
}
