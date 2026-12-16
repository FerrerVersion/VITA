import { fireTrigger } from '@/services/automations/engine';
import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { normalize } from '@/utils/text';
import { nowISO } from '@/utils/id';
import type { ShoppingItem } from '@/types/entities';

/** Diccionario local para sugerir la categoría de un producto (sin servicios externos). */
const CATEGORY_WORDS: Record<string, string[]> = {
  'Frutas y verduras': ['naranja', 'manzana', 'platano', 'pera', 'uva', 'fresa', 'limon', 'melon', 'sandia', 'kiwi', 'aguacate', 'tomate', 'lechuga', 'cebolla', 'ajo', 'patata', 'zanahoria', 'pimiento', 'calabacin', 'berenjena', 'pepino', 'espinaca', 'brocoli', 'champinon', 'seta', 'fruta', 'verdura', 'mandarina', 'melocoton', 'puerro', 'judia'],
  Carne: ['pollo', 'ternera', 'cerdo', 'carne', 'jamon', 'chorizo', 'salchicha', 'pavo', 'cordero', 'hamburguesa', 'lomo', 'bacon', 'embutido', 'filete'],
  Pescado: ['pescado', 'salmon', 'atun', 'merluza', 'bacalao', 'gamba', 'langostino', 'mejillon', 'calamar', 'sardina', 'dorada', 'lubina', 'marisco'],
  'Lácteos': ['leche', 'yogur', 'queso', 'mantequilla', 'nata', 'huevo', 'kefir', 'requeson'],
  'Panadería': ['pan', 'barra', 'baguette', 'bolleria', 'croissant', 'magdalena', 'galleta', 'tostada', 'bizcocho'],
  Bebidas: ['agua', 'zumo', 'refresco', 'cerveza', 'vino', 'cafe', 'te ', 'infusion', 'cola', 'gaseosa', 'cava'],
  Congelados: ['congelad', 'helado', 'pizza'],
  Despensa: ['arroz', 'pasta', 'macarron', 'espagueti', 'harina', 'azucar', 'sal', 'aceite', 'vinagre', 'legumbre', 'garbanzo', 'lenteja', 'alubia', 'conserva', 'tomate frito', 'cereal', 'avena', 'especia', 'chocolate', 'miel', 'mermelada', 'caldo', 'atun en lata'],
  Limpieza: ['detergente', 'lejia', 'suavizante', 'friegasuelos', 'lavavajillas', 'bayeta', 'estropajo', 'papel de cocina', 'bolsas de basura', 'limpiador', 'fregona'],
  Higiene: ['champu', 'gel', 'jabon', 'pasta de dientes', 'dentifrico', 'cepillo', 'desodorante', 'papel higienico', 'compresa', 'tampon', 'cuchilla', 'crema', 'colonia', 'panal'],
  Mascotas: ['pienso', 'arena', 'comida de perro', 'comida de gato', 'snack perro', 'chuche'],
};

export function guessCategory(name: string): string | undefined {
  const n = ` ${normalize(name)} `;
  // Gana la coincidencia más larga ("pañales" → Higiene y no "pan" → Panadería).
  let best: { cat: string; len: number } | undefined;
  for (const [cat, words] of Object.entries(CATEGORY_WORDS)) {
    for (const w of words) {
      const k = normalize(w).trim();
      if (n.includes(` ${k}`) && (!best || k.length > best.len)) best = { cat, len: k.length };
    }
  }
  return best?.cat;
}

/** Guarda el producto en el catálogo de frecuentes (sin duplicados gracias a nameKey único). */
export async function rememberProduct(p: { name: string; category?: string; unit?: string; price?: number }) {
  const nameKey = normalize(p.name);
  if (!nameKey) return;
  const existing = await db.frequentProducts.where('nameKey').equals(nameKey).first();
  if (existing) {
    await db.frequentProducts.update(existing.id, {
      uses: existing.uses + 1,
      category: p.category ?? existing.category,
      unit: p.unit ?? existing.unit,
      lastPrice: p.price ?? existing.lastPrice,
      updatedAt: nowISO(),
    });
  } else {
    await createRecord('frequentProducts', { name: p.name.trim(), nameKey, category: p.category, unit: p.unit, lastPrice: p.price, uses: 1, favorite: 0 }, { log: false });
  }
}

/** Añade un producto a una lista; si ya está pendiente con el mismo nombre, suma la cantidad. */
export async function addToList(listId: string, item: Partial<ShoppingItem> & { name: string }) {
  const key = normalize(item.name);
  const pending = await db.shoppingItems.where('[listId+bought]').equals([listId, 0]).toArray();
  const same = pending.find((p) => normalize(p.name) === key && (p.unit ?? '') === (item.unit ?? ''));
  if (same) {
    await updateRecord('shoppingItems', same.id, {
      quantity: (same.quantity ?? 1) + (item.quantity ?? 1),
      ...(same.category ? {} : { category: item.category ?? guessCategory(same.name) }),
    });
    return same.id;
  }
  const freq = await db.frequentProducts.where('nameKey').equals(key).first();
  const rec = await createRecord('shoppingItems', {
    listId,
    quantity: 1,
    priority: 'medium',
    ...item,
    name: item.name.trim(),
    category: item.category ?? freq?.category ?? guessCategory(item.name),
    unit: item.unit ?? freq?.unit,
    estimatedPrice: item.estimatedPrice ?? freq?.lastPrice,
    bought: 0,
  }, { log: false });
  await rememberProduct({ name: item.name, category: rec.category, unit: rec.unit });
  return rec.id;
}

export async function setBought(item: ShoppingItem, bought: boolean) {
  await updateRecord('shoppingItems', item.id, { bought: bought ? 1 : 0, boughtAt: bought ? nowISO() : undefined });
  if (bought) {
    // Lista completada: todos sus productos comprados → activador «Compra terminada».
    const items = await db.shoppingItems.where('listId').equals(item.listId).toArray();
    if (items.length && items.every((i) => i.bought)) {
      const list = await db.shoppingLists.get(item.listId);
      const amount = items.reduce((a, i) => a + (i.realPrice ?? i.estimatedPrice ?? 0) * (i.realPrice ? 1 : (i.quantity ?? 1)), 0);
      fireTrigger('shopping.completed', { table: 'shoppingLists', record: { ...(list ?? {}), id: `${item.listId}:${items.map((i) => i.boughtAt ?? '').sort().at(-1) ?? ''}`, title: list?.name ?? 'Lista de la compra', amount: amount || undefined } });
    }
  }
}

/** Lista activa por defecto (la más reciente) o crea una nueva. */
export async function ensureDefaultList(): Promise<string> {
  const active = await db.shoppingLists.where('status').equals('active').reverse().sortBy('updatedAt');
  if (active[0]) return active[0].id;
  return (await createRecord('shoppingLists', { name: 'Mi lista', status: 'active', icon: '🛒', color: '#6E9E7A' })).id;
}
