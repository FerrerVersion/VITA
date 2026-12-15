import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { ChefHat, Clock, Heart, ShoppingCart, Star, UtensilsCrossed } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { toggleFavorite } from '@/components/shared/actions';
import { recipeDef } from './def';
import { mealDef } from '@/features/meals/def';
import { addToShopping } from '@/features/shopping/AddToShoppingModal';
import { DIFFICULTY, RECIPE_CATEGORIES, optionColor, optionLabel, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import type { Recipe } from '@/types/entities';

export const totalTime = (r: Recipe) => (r.prepTime ?? 0) + (r.cookTime ?? 0);

export function recipeToShopping(r: Recipe, servings = r.servings) {
  const factor = servings / (r.servings || 1);
  addToShopping(
    r.ingredients.map((i) => ({ name: i.name, quantity: i.quantity ? Math.round(i.quantity * factor * 100) / 100 : undefined, unit: i.unit, sourceRecipeId: r.id })),
    `Ingredientes de «${r.title}»`,
  );
}

export default function RecipesPage() {
  const meta = MODULE_BY_KEY.recipes;
  const nav = useNavigate();
  const recipes = useLiveQuery(() => db.recipes.toArray(), []);
  const cats = [...new Set([...(recipes ?? []).map((r) => r.category).filter(Boolean) as string[], ...RECIPE_CATEGORIES])];
  return (
    <Page wide>
      <PageHeader title="Recetas" subtitle="Tu recetario personal" icon={meta.icon} color={meta.color} actions={<Button variant="primary" onClick={() => openForm(recipeDef, undefined, (id) => nav(`/recetas/${id}`))}>Nueva receta</Button>} />
      <EntityList<Recipe>
        def={recipeDef}
        items={recipes}
        viewKey="recipes"
        defaultView="grid"
        gridClassName="grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
        onOpen={(r) => nav(`/recetas/${r.id}`)}
        search={(r) => [r.title, r.description, r.category, ...r.ingredients.map((i) => i.name)]}
        filters={[
          { key: 'category', label: 'Categoría', options: toOptions(cats), get: (r) => r.category },
          { key: 'difficulty', label: 'Dificultad', options: DIFFICULTY, get: (r) => r.difficulty },
          { key: 'fav', label: 'Favoritas', options: [{ value: '1', label: 'Favoritas' }], get: (r) => (r.favorite ? '1' : '0') },
        ]}
        sorts={[
          { key: 'recent', label: 'Recientes', fn: (a, b) => b.updatedAt.localeCompare(a.updatedAt) },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.title.localeCompare(b.title) },
          { key: 'time', label: 'Tiempo', fn: (a, b) => totalTime(a) - totalTime(b) },
          { key: 'rating', label: 'Valoración', fn: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) },
        ]}
        extraActions={(r) => [
          { label: r.favorite ? 'Quitar de favoritas' : 'Marcar favorita', icon: Heart, onSelect: () => toggleFavorite('recipes', r.id, r.favorite) },
          { label: 'Añadir ingredientes a la compra', icon: ShoppingCart, onSelect: () => recipeToShopping(r) },
          { label: 'Añadir al menú', icon: UtensilsCrossed, onSelect: () => openForm(mealDef, { recipeId: r.id, servings: r.servings }) },
        ]}
        renderCard={(r) => (
          <div>
            <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-warning/30 to-accent/20">
              {r.photoIds?.[0] ? <BlobImage id={r.photoIds[0]} className="size-full" /> : <ChefHat className="absolute inset-0 m-auto text-white/80" size={40} />}
              {!!r.favorite && <Heart size={16} className="absolute top-2 left-2 fill-danger text-danger drop-shadow" />}
            </div>
            <div className="p-3">
              <h3 className="line-clamp-2 pr-6 text-sm font-bold">{r.title}</h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                {totalTime(r) > 0 && <span className="inline-flex items-center gap-1"><Clock size={12} /> {totalTime(r)} min</span>}
                <span style={{ color: optionColor(DIFFICULTY, r.difficulty) }}>{optionLabel(DIFFICULTY, r.difficulty)}</span>
                {!!r.rating && <span className="inline-flex items-center gap-0.5"><Star size={12} className="fill-warning text-warning" />{r.rating}</span>}
              </div>
            </div>
          </div>
        )}
        renderRow={(r) => (
          <RowContent
            leading={r.photoIds?.[0] ? <BlobImage id={r.photoIds[0]} className="size-11 rounded-xl" /> : <IconTile icon={ChefHat} color={meta.color} size={44} />}
            title={r.title}
            subtitle={[r.category, totalTime(r) ? `${totalTime(r)} min` : '', `${r.servings} raciones`, `${r.ingredients.length} ingredientes`].filter(Boolean).join(' · ')}
            trailing={r.difficulty ? <Badge color={optionColor(DIFFICULTY, r.difficulty)}>{optionLabel(DIFFICULTY, r.difficulty)}</Badge> : undefined}
          />
        )}
        empty={{ icon: ChefHat, title: 'Tu recetario está vacío', description: 'Guarda tus recetas favoritas con ingredientes y pasos.', color: meta.color }}
      />
    </Page>
  );
}
