import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { ChefHat, ChevronLeft, ChevronRight, Clock, Copy, Heart, Minus, Pencil, Play, Plus, ShoppingCart, Trash2, UtensilsCrossed, X } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Checkbox } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { DetailHero } from '@/components/shared/DetailHero';
import { RatingInput } from '@/components/shared/Pickers';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, duplicate, toggleFavorite } from '@/components/shared/actions';
import { updateRecord } from '@/database/repositories/base';
import { recipeDef } from './def';
import { recipeToShopping, totalTime } from './RecipesPage';
import { mealDef } from '@/features/meals/def';
import { DIFFICULTY, optionColor, optionLabel } from '@/constants/options';

const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toLocaleString('es-ES'));

export default function RecipeDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const r = useLiveQuery(async () => (await db.recipes.get(id)) ?? null, [id]);
  const [servings, setServings] = useState<number | null>(null);
  const [have, setHave] = useState<Set<string>>(new Set());
  const [cook, setCook] = useState<number | null>(null);

  if (r === undefined) return <Page><div className="h-60" /></Page>;
  if (!r) return <Page><EmptyState icon={ChefHat} title="Receta no encontrada" action={<Button onClick={() => nav('/recetas')}>Volver</Button>} /></Page>;

  const sv = servings ?? r.servings;
  const factor = sv / (r.servings || 1);

  return (
    <Page>
      <DetailHero
        back="/recetas"
        photos={r.photoIds}
        color="#D08A5C"
        title={r.title}
        subtitle={r.category}
        badges={<>
          {r.difficulty && <Badge variant="solid" color={optionColor(DIFFICULTY, r.difficulty)}>{optionLabel(DIFFICULTY, r.difficulty)}</Badge>}
          {totalTime(r) > 0 && <Badge variant="solid" color="#2C3A33"><Clock size={12} className="mr-1 inline" />{totalTime(r)} min</Badge>}
        </>}
        actions={<>
          <IconButton icon={Heart} label={r.favorite ? 'Quitar de favoritas' : 'Favorita'} size="sm" className={r.favorite ? 'text-danger [&_svg]:fill-current' : ''} onClick={() => toggleFavorite('recipes', r.id, r.favorite)} />
          <IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(recipeDef, r)} />
          <IconButton icon={Copy} label="Duplicar" size="sm" onClick={async () => { const c = await duplicate('recipes', r.id); if (c) nav(`/recetas/${c}`); }} />
          <IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('recipes', [r.id], { onDone: () => nav('/recetas') })} />
        </>}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="primary" icon={Play} disabled={!r.steps.length} onClick={() => setCook(0)}>Modo cocina</Button>
        <Button variant="secondary" icon={ShoppingCart} disabled={!r.ingredients.length} onClick={() => recipeToShopping({ ...r, ingredients: r.ingredients.filter((i) => !have.has(i.id)) }, sv)}>Añadir a la compra</Button>
        <Button variant="secondary" icon={UtensilsCrossed} onClick={() => openForm(mealDef, { recipeId: r.id, servings: sv })}>Añadir al menú</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <section className="card h-fit p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">Ingredientes</h3>
            <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1">
              <IconButton icon={Minus} label="Menos raciones" size="sm" onClick={() => setServings(Math.max(1, sv - 1))} />
              <span className="min-w-16 text-center text-sm font-bold tabular">{sv} {sv === 1 ? 'ración' : 'raciones'}</span>
              <IconButton icon={Plus} label="Más raciones" size="sm" onClick={() => setServings(sv + 1)} />
            </div>
          </div>
          {r.ingredients.length === 0 ? <p className="text-sm text-muted">Sin ingredientes.</p> : (
            <ul className="space-y-1">
              {r.ingredients.map((i) => (
                <li key={i.id} className="rounded-lg px-1 py-1 hover:bg-surface-2">
                  <Checkbox
                    checked={have.has(i.id)}
                    onChange={(v) => { const n = new Set(have); if (v) n.add(i.id); else n.delete(i.id); setHave(n); }}
                    label={<span className={have.has(i.id) ? 'text-muted line-through' : ''}>{i.quantity ? <b className="tabular">{fmtQty(i.quantity * factor)} {i.unit ?? ''} </b> : null}{i.name}</span>}
                  />
                </li>
              ))}
            </ul>
          )}
          {have.size > 0 && <p className="mt-2 text-xs text-muted">Los ingredientes marcados (ya los tienes) no se añadirán a la compra.</p>}
          {servings !== null && servings !== r.servings && (
            <button type="button" className="mt-3 text-xs font-semibold text-accent-strong" onClick={() => updateRecord('recipes', r.id, { servings: sv, ingredients: r.ingredients.map((i) => ({ ...i, quantity: i.quantity ? Math.round(i.quantity * factor * 100) / 100 : i.quantity })) }).then(() => setServings(null))}>
              Guardar como raciones por defecto
            </button>
          )}
        </section>
        <div className="space-y-4">
          <section className="card p-4">
            <h3 className="mb-3 font-bold">Preparación</h3>
            {r.steps.length === 0 ? <p className="text-sm text-muted">Sin pasos.</p> : (
              <ol className="space-y-3">
                {r.steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent-ink">{i + 1}</span>
                    <p className="pt-0.5 whitespace-pre-wrap">{s}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
            <span><span className="text-muted">Preparación:</span> <b>{r.prepTime ?? 0} min</b></span>
            <span><span className="text-muted">Cocción:</span> <b>{r.cookTime ?? 0} min</b></span>
            <span className="flex items-center gap-2"><span className="text-muted">Valoración:</span> <RatingInput value={r.rating} onChange={(v) => updateRecord('recipes', r.id, { rating: v })} size={18} /></span>
          </section>
          {(r.description || r.notes) && <section className="card space-y-2 p-4">{r.description && <p className="whitespace-pre-wrap">{r.description}</p>}{r.notes && <p className="rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">{r.notes}</p>}</section>}
        </div>
      </div>
      <CookMode steps={r.steps} title={r.title} index={cook} onChange={setCook} />
    </Page>
  );
}

function CookMode({ steps, title, index, onChange }: { steps: string[]; title: string; index: number | null; onChange: (i: number | null) => void }) {
  // Mantener la pantalla encendida si el navegador lo permite
  useEffect(() => {
    if (index === null) return;
    let lock: { release: () => Promise<void> } | undefined;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => undefined);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') onChange(Math.min(steps.length - 1, (index ?? 0) + 1));
      if (e.key === 'ArrowLeft') onChange(Math.max(0, (index ?? 0) - 1));
      if (e.key === 'Escape') onChange(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      lock?.release().catch(() => undefined);
    };
  }, [index, steps.length, onChange]);

  return (
    <AnimatePresence>
      {index !== null && (
        <motion.div className="fixed inset-0 z-[80] flex flex-col bg-bg pt-safe pb-safe" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} role="dialog" aria-label="Modo cocina">
          <header className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted">Modo cocina</p>
              <h2 className="truncate font-bold">{title}</h2>
            </div>
            <IconButton icon={X} label="Salir" onClick={() => onChange(null)} />
          </header>
          <div className="mx-4 flex gap-1">
            {steps.map((_, i) => <button key={i} type="button" aria-label={`Paso ${i + 1}`} onClick={() => onChange(i)} className={`h-1.5 flex-1 rounded-full ${i <= index ? 'bg-accent' : 'bg-surface-3'}`} />)}
          </div>
          <div className="flex flex-1 items-center justify-center overflow-y-auto px-6">
            <AnimatePresence mode="wait">
              <motion.div key={index} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="max-w-2xl text-center">
                <p className="mb-4 text-sm font-bold tracking-wider text-accent-strong uppercase">Paso {index + 1} de {steps.length}</p>
                <p className="font-serif text-2xl leading-relaxed sm:text-3xl">{steps[index]}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <footer className="flex gap-3 p-4">
            <Button size="lg" variant="secondary" icon={ChevronLeft} className="flex-1" disabled={index === 0} onClick={() => onChange(index - 1)}>Anterior</Button>
            {index < steps.length - 1 ? (
              <Button size="lg" variant="primary" iconRight={ChevronRight} className="flex-1" onClick={() => onChange(index + 1)}>Siguiente</Button>
            ) : (
              <Button size="lg" variant="primary" className="flex-1" onClick={() => onChange(null)}>¡Listo! 🍽️</Button>
            )}
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
