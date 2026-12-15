import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Copy, Heart, Plus, ShoppingCart, Star, Trash2, UtensilsCrossed, CalendarRange, Pencil } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Segmented } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Menu } from '@/components/ui/Menu';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from '@/components/ui/Toast';
import { confirm } from '@/components/ui/Confirm';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo } from '@/components/shared/actions';
import { mealDef } from './def';
import { addToShopping, type ShoppingCandidate } from '@/features/shopping/AddToShoppingModal';
import { MEAL_SLOTS } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { usePrefs } from '@/hooks/usePrefs';
import { capitalize, fmt, toISODate, todayISO, parseDate } from '@/utils/dates';
import { normalize } from '@/utils/text';
import { createRecord } from '@/database/repositories/base';
import { cn } from '@/utils/cn';
import type { FavoriteMenu, Meal, MealSlot, Recipe } from '@/types/entities';

type View = 'day' | 'week' | 'month' | 'favorites';

async function copyMeals(meals: Meal[], shiftDays: number) {
  for (const m of meals) {
    const d = toISODate(addDays(parseDate(m.date)!, shiftDays));
    await createRecord('meals', { date: d, slot: m.slot, recipeId: m.recipeId, title: m.title, servings: m.servings, notes: m.notes }, { log: false });
  }
}

/** Suma ingredientes de las recetas de un periodo, escalados por raciones y agrupados por nombre+unidad. */
async function shoppingFromMeals(meals: Meal[], recipes: Map<string, Recipe>) {
  const acc = new Map<string, ShoppingCandidate>();
  for (const m of meals) {
    const r = m.recipeId ? recipes.get(m.recipeId) : undefined;
    if (!r) continue;
    const factor = (m.servings ?? r.servings) / (r.servings || 1);
    for (const i of r.ingredients) {
      const k = `${normalize(i.name)}|${i.unit ?? ''}`;
      const prev = acc.get(k);
      const q = i.quantity ? i.quantity * factor : undefined;
      if (prev) prev.quantity = (prev.quantity ?? 0) + (q ?? 0) || undefined;
      else acc.set(k, { name: i.name, quantity: q, unit: i.unit, sourceRecipeId: r.id });
    }
  }
  const inventory = await db.inventory.toArray();
  const list = [...acc.values()].map((c) => {
    if (c.quantity) c.quantity = Math.round(c.quantity * 100) / 100;
    const inv = inventory.find((x) => normalize(x.name) === normalize(c.name) && x.quantity > 0);
    return inv ? { ...c, checked: false, hint: `Tienes ${inv.quantity} ${inv.unit ?? ''} en el inventario` } : c;
  });
  if (!list.length) return toast.info('Las comidas de este periodo no tienen recetas con ingredientes');
  addToShopping(list, 'Ingredientes del menú');
}

export default function MealsPage() {
  const meta = MODULE_BY_KEY.meals;
  const nav = useNavigate();
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const [view, setView] = useState<View>(() => (window.innerWidth < 640 ? 'day' : 'week'));
  const [cursor, setCursor] = useState(new Date());
  const [copyDialog, setCopyDialog] = useState<null | { meals: Meal[]; from: string; label: string }>(null);
  const [favDialog, setFavDialog] = useState<null | { meals: Meal[]; from: string; days: number }>(null);

  const range = useMemo(() => {
    if (view === 'day') return { from: cursor, to: cursor };
    if (view === 'week') return { from: startOfWeek(cursor, { weekStartsOn }), to: endOfWeek(cursor, { weekStartsOn }) };
    return { from: startOfWeek(startOfMonth(cursor), { weekStartsOn }), to: endOfWeek(endOfMonth(cursor), { weekStartsOn }) };
  }, [view, cursor, weekStartsOn]);
  const fromISO = toISODate(range.from);
  const toISO = toISODate(range.to);
  const meals = useLiveQuery(() => db.meals.where('date').between(fromISO, toISO, true, true).toArray(), [fromISO, toISO]) ?? [];
  const recipesArr = useLiveQuery(() => db.recipes.toArray(), []);
  const favorites = useLiveQuery(() => db.favoriteMenus.toArray(), []) ?? [];
  const recipes = useMemo(() => new Map((recipesArr ?? []).map((r) => [r.id, r])), [recipesArr]);
  const days = eachDayOfInterval({ start: range.from, end: range.to });

  const mealsOf = (iso: string) => meals.filter((m) => m.date === iso);
  const label = (m: Meal) => (m.recipeId ? recipes.get(m.recipeId)?.title ?? 'Receta eliminada' : m.title ?? '');
  const slotIdx = (s: MealSlot) => MEAL_SLOTS.findIndex((o) => o.value === s);

  const move = (dir: number) => setCursor((c) => (view === 'day' ? addDays(c, dir) : view === 'week' ? addWeeks(c, dir) : addMonths(c, dir)));
  const title = view === 'day' ? capitalize(fmt(cursor, "EEEE d 'de' MMMM")) : view === 'week' ? `${fmt(range.from, 'd MMM')} – ${fmt(range.to, 'd MMM yyyy')}` : capitalize(fmt(cursor, 'MMMM yyyy'));

  const periodMeals = view === 'month' ? meals.filter((m) => isSameMonth(parseDate(m.date)!, cursor)) : meals;

  const renderMealChip = (m: Meal) => {
    const r = m.recipeId ? recipes.get(m.recipeId) : undefined;
    return (
      <div className="group flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1.5 text-sm">
        <button type="button" className="min-w-0 flex-1 line-clamp-2 text-left break-words" onClick={() => openForm(mealDef, m)}>
          {label(m)}
          {m.servings ? <span className="text-xs text-muted"> · {m.servings} rac.</span> : null}
        </button>
        <Menu
          items={[
            ...(r ? [{ label: 'Ver receta', icon: UtensilsCrossed, onSelect: () => nav(`/recetas/${r.id}`) }] : []),
            { label: 'Editar', icon: Pencil, onSelect: () => openForm(mealDef, m) },
            { label: 'Duplicar al día siguiente', icon: Copy, onSelect: () => copyMeals([m], 1).then(() => toast.success('Comida duplicada')) },
            'divider',
            { label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('meals', [m.id], { skipConfirm: true }) },
          ]}
          className="opacity-60 group-hover:opacity-100"
        />
      </div>
    );
  };

  const renderDay = (day: Date, compact?: boolean) => {
    const iso = toISODate(day);
    const list = mealsOf(iso);
    return (
      <section key={day.toISOString()} className={cn('card flex flex-col p-3', isToday(day) && 'ring-2 ring-accent/50')}>
        <header className="mb-2 flex items-center justify-between gap-1">
          <h3 className="text-sm font-bold">{capitalize(fmt(day, compact ? 'EEE d' : "EEEE d 'de' MMM"))}</h3>
          <Menu
            items={[
              { label: 'Añadir comida', icon: Plus, onSelect: () => openForm(mealDef, { date: iso }) },
              { label: 'Duplicar día…', icon: Copy, disabled: !list.length, onSelect: () => setCopyDialog({ meals: list, from: iso, label: 'día' }) },
              { label: 'Guardar como menú favorito', icon: Heart, disabled: !list.length, onSelect: () => setFavDialog({ meals: list, from: iso, days: 1 }) },
              { label: 'Ingredientes a la compra', icon: ShoppingCart, disabled: !list.length, onSelect: () => shoppingFromMeals(list, recipes) },
              'divider',
              { label: 'Vaciar día', icon: Trash2, danger: true, disabled: !list.length, onSelect: () => deleteWithUndo('meals', list.map((m) => m.id), { label: 'las comidas de este día' }) },
            ]}
          />
        </header>
        <div className="flex flex-1 flex-col gap-2">
          {MEAL_SLOTS.map((s) => {
            const items = list.filter((m) => m.slot === s.value);
            if (compact && !items.length) return null;
            return (
              <div key={s.value}>
                <p className="mb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">{s.label}</p>
                <div className="space-y-1">
                  {items.map((m) => <div key={m.id}>{renderMealChip(m)}</div>)}
                  {!compact && (
                    <button type="button" onClick={() => openForm(mealDef, { date: iso, slot: s.value })} className="flex w-full items-center gap-1 rounded-lg border border-dashed border-line px-2 py-1.5 text-xs text-muted hover:border-accent hover:text-accent-strong">
                      <Plus size={13} /> Añadir
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {compact && (
            <button type="button" onClick={() => openForm(mealDef, { date: iso })} className="mt-auto flex items-center justify-center gap-1 rounded-lg border border-dashed border-line py-1.5 text-xs text-muted hover:border-accent hover:text-accent-strong">
              <Plus size={13} /> Añadir
            </button>
          )}
        </div>
      </section>
    );
  };

  return (
    <Page wide>
      <PageHeader
        title="Alimentación"
        subtitle="Planifica tus comidas de la semana"
        icon={meta.icon}
        color={meta.color}
        actions={<Button variant="primary" icon={Plus} onClick={() => openForm(mealDef, { date: view === 'day' ? toISODate(cursor) : todayISO() })}>Añadir comida</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented<View> value={view} onChange={setView} layoutId="meal-view" options={[{ value: 'day', label: 'Día' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'favorites', label: 'Favoritos' }]} />
        {view !== 'favorites' && (
          <div className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Anterior" onClick={() => move(-1)} />
            <button type="button" className="min-w-40 rounded-lg px-2 py-1 text-center text-sm font-bold hover:bg-surface-2" onClick={() => setCursor(new Date())} title="Ir a hoy">{title}</button>
            <IconButton icon={ChevronRight} label="Siguiente" onClick={() => move(1)} />
          </div>
        )}
      </div>

      {view !== 'favorites' && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button size="sm" variant="soft" icon={ShoppingCart} disabled={!periodMeals.length} onClick={() => shoppingFromMeals(periodMeals, recipes)}>Ingredientes a la compra</Button>
          {view === 'week' && (
            <>
              <Button size="sm" variant="secondary" icon={Copy} disabled={!meals.length} onClick={() => setCopyDialog({ meals, from: fromISO, label: 'semana' })}>Duplicar semana</Button>
              <Button size="sm" variant="secondary" icon={Heart} disabled={!meals.length} onClick={() => setFavDialog({ meals, from: fromISO, days: 7 })}>Guardar semana como favorita</Button>
            </>
          )}
        </div>
      )}

      {view === 'day' && renderDay(cursor)}

      {view === 'week' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          {days.map((d) => renderDay(d, true))}
        </div>
      )}

      {view === 'month' && (
        <div className="card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line text-center text-[11px] font-semibold text-muted uppercase">
            {days.slice(0, 7).map((d) => <div key={d.toISOString()} className="py-2">{fmt(d, 'EEEEEE')}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const list = mealsOf(toISODate(d)).sort((a, b) => slotIdx(a.slot) - slotIdx(b.slot));
              return (
                <button key={d.toISOString()} type="button" onClick={() => { setCursor(d); setView('day'); }} className={cn('min-h-20 border-r border-b border-line p-1.5 text-left align-top hover:bg-surface-2 sm:min-h-28', !isSameMonth(d, cursor) && 'opacity-40')}>
                  <span className={cn('inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold', isToday(d) && 'bg-accent text-white')}>{fmt(d, 'd')}</span>
                  <div className="mt-1 hidden space-y-0.5 sm:block">
                    {list.slice(0, 3).map((m) => <p key={m.id} className="truncate rounded bg-surface-2 px-1 text-[11px]">{label(m)}</p>)}
                    {list.length > 3 && <p className="text-[11px] text-muted">+{list.length - 3}</p>}
                  </div>
                  {list.length > 0 && <span className="mt-1 block size-1.5 rounded-full bg-accent sm:hidden" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === 'favorites' && <FavoritesView favorites={favorites} recipes={recipes} />}

      <CopyDialog state={copyDialog} onClose={() => setCopyDialog(null)} />
      <FavoriteDialog state={favDialog} onClose={() => setFavDialog(null)} />
    </Page>
  );
}

function CopyDialog({ state, onClose }: { state: null | { meals: Meal[]; from: string; label: string }; onClose: () => void }) {
  const [target, setTarget] = useState('');
  const isWeek = state?.label === 'semana';
  const defaultTarget = state ? toISODate(addDays(parseDate(state.from)!, isWeek ? 7 : 1)) : '';
  const value = target || defaultTarget;
  const submit = async () => {
    if (!state || !value) return;
    const shift = Math.round((parseDate(value)!.getTime() - parseDate(state.from)!.getTime()) / 86400000);
    if (shift === 0) return toast.error('Elige una fecha distinta');
    const span = isWeek ? 7 : 1;
    const existing = await db.meals.where('date').between(value, toISODate(addDays(parseDate(value)!, span - 1)), true, true).count();
    if (existing && !(await confirm({ title: 'Ya hay comidas en ese periodo', message: `Se añadirán ${state.meals.length} comidas junto a las ${existing} existentes.`, confirmLabel: 'Duplicar igualmente' }))) return;
    await copyMeals(state.meals, shift);
    toast.success(isWeek ? 'Semana duplicada' : 'Día duplicado');
    setTarget('');
    onClose();
  };
  return (
    <Modal open={!!state} onClose={() => { setTarget(''); onClose(); }} title={isWeek ? 'Duplicar semana' : 'Duplicar día'} size="sm" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={submit}>Duplicar</Button></>}>
      <Field label={isWeek ? 'Primer día de la semana destino' : 'Día destino'} htmlFor="copy-date">
        <Input id="copy-date" type="date" value={value} onChange={(e) => setTarget(e.target.value)} />
      </Field>
      <p className="mt-2 text-sm text-muted">Se copiarán {state?.meals.length ?? 0} comidas.</p>
    </Modal>
  );
}

function FavoriteDialog({ state, onClose }: { state: null | { meals: Meal[]; from: string; days: number }; onClose: () => void }) {
  const [name, setName] = useState('');
  const submit = async () => {
    if (!state || !name.trim()) return;
    const start = parseDate(state.from)!.getTime();
    await createRecord('favoriteMenus', {
      name: name.trim(),
      days: state.days,
      meals: state.meals.map((m) => ({ dayOffset: Math.round((parseDate(m.date)!.getTime() - start) / 86400000), slot: m.slot, recipeId: m.recipeId, title: m.title, servings: m.servings })),
    });
    toast.success('Menú guardado en favoritos');
    setName('');
    onClose();
  };
  return (
    <Modal open={!!state} onClose={onClose} title="Guardar menú favorito" size="sm" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={submit} disabled={!name.trim()}>Guardar</Button></>}>
      <Field label="Nombre del menú" htmlFor="fav-name">
        <Input id="fav-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={state?.days === 7 ? 'Semana mediterránea' : 'Domingo de pasta'} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      </Field>
    </Modal>
  );
}

function FavoritesView({ favorites, recipes }: { favorites: FavoriteMenu[]; recipes: Map<string, Recipe> }) {
  const [apply, setApply] = useState<FavoriteMenu | null>(null);
  const [date, setDate] = useState(todayISO());
  if (!favorites.length) return <EmptyState icon={Star} title="Sin menús favoritos" description="Guarda un día o una semana como favorito para reutilizarlo cuando quieras." color="#D08A5C" />;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {favorites.map((f) => (
          <section key={f.id} className="card p-4">
            <div className="mb-2 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold">{f.name}</h3>
                <p className="text-xs text-muted">{f.days === 7 ? 'Menú semanal' : 'Menú de un día'} · {f.meals.length} comidas</p>
              </div>
              <Menu items={[{ label: 'Eliminar', icon: Trash2, danger: true, onSelect: () => deleteWithUndo('favoriteMenus', [f.id]) }]} />
            </div>
            <ul className="mb-3 space-y-0.5 text-sm text-ink-2">
              {f.meals.slice(0, 5).map((m, i) => (
                <li key={i} className="truncate">
                  {f.days > 1 && <span className="text-muted">D{m.dayOffset + 1} · </span>}
                  {m.recipeId ? recipes.get(m.recipeId)?.title ?? 'Receta eliminada' : m.title}
                </li>
              ))}
              {f.meals.length > 5 && <li className="text-xs text-muted">y {f.meals.length - 5} más…</li>}
            </ul>
            <Button size="sm" variant="soft" icon={CalendarRange} className="w-full" onClick={() => setApply(f)}>Aplicar al calendario</Button>
          </section>
        ))}
      </div>
      <Modal
        open={!!apply}
        onClose={() => setApply(null)}
        title={`Aplicar «${apply?.name ?? ''}»`}
        size="sm"
        footer={<><Button variant="ghost" onClick={() => setApply(null)}>Cancelar</Button><Button variant="primary" onClick={async () => {
          if (!apply) return;
          const start = parseDate(date)!;
          for (const m of apply.meals) await createRecord('meals', { date: toISODate(addDays(start, m.dayOffset)), slot: m.slot, recipeId: m.recipeId, title: m.title, servings: m.servings }, { log: false });
          toast.success('Menú aplicado');
          setApply(null);
        }}>Aplicar</Button></>}
      >
        <Field label={apply?.days === 7 ? 'Empezar el día' : 'Día'} htmlFor="apply-date"><Input id="apply-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <p className="mt-2 text-sm text-muted">Puedes consultar los menús anteriores navegando hacia atrás en las vistas de día, semana o mes. ¿Buscas recetas? <Link className="font-semibold text-accent-strong" to="/recetas">Ir al recetario</Link></p>
      </Modal>
    </>
  );
}
