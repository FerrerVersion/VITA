import { db } from '@/database/db';
import { matches } from '@/utils/text';
import { formatMoney } from '@/utils/money';
import { formatDate } from '@/utils/dates';
import { MODULE_BY_KEY } from '@/constants/modules';

export interface SearchHit {
  id: string;
  title: string;
  subtitle?: string;
  link: string;
}

export interface SearchGroup {
  key: string;
  label: string;
  hits: SearchHit[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Source = {
  key: string;
  label: string;
  table: string;
  fields: string[];
  title: (r: Record<string, any>) => string;
  subtitle?: (r: Record<string, any>) => string | undefined;
  link: (r: Record<string, any>) => string;
};

export const SEARCH_SOURCES: Source[] = [
  { key: 'tasks', label: 'Tareas', table: 'tasks', fields: ['title', 'description', 'notes', 'category'], title: (r) => r.title, subtitle: (r) => (r.dueDate ? formatDate(r.dueDate, 'relative') : r.category), link: (r) => `/tareas?open=${r.id}` },
  { key: 'shoppingItems', label: 'Productos', table: 'shoppingItems', fields: ['name', 'description', 'category', 'notes'], title: (r) => r.name, subtitle: (r) => (r.bought ? 'Comprado' : r.category), link: (r) => `/compra/${r.listId}` },
  { key: 'shoppingLists', label: 'Listas de compra', table: 'shoppingLists', fields: ['name', 'description'], title: (r) => r.name, link: (r) => `/compra/${r.id}` },
  { key: 'events', label: 'Eventos', table: 'events', fields: ['title', 'description', 'location', 'notes'], title: (r) => r.title, subtitle: (r) => formatDate(r.startDate), link: (r) => `/calendario?evento=${r.id}` },
  { key: 'contacts', label: 'Personas', table: 'contacts', fields: ['name', 'lastName', 'relation', 'notes'], title: (r) => `${r.name} ${r.lastName ?? ''}`.trim(), subtitle: (r) => r.relation, link: (r) => `/personas?open=${r.id}` },
  { key: 'importantDates', label: 'Fechas importantes', table: 'importantDates', fields: ['title', 'description'], title: (r) => r.title, subtitle: (r) => formatDate(r.date), link: (r) => `/fechas?open=${r.id}` },
  { key: 'plans', label: 'Planes', table: 'plans', fields: ['title', 'description', 'location', 'address', 'notes', 'category'], title: (r) => r.title, subtitle: (r) => r.category, link: (r) => `/planes?open=${r.id}` },
  { key: 'memories', label: 'Recuerdos', table: 'memories', fields: ['title', 'description', 'location', 'category'], title: (r) => r.title, subtitle: (r) => formatDate(r.date), link: (r) => `/recuerdos?open=${r.id}` },
  { key: 'wishes', label: 'Deseos', table: 'wishes', fields: ['title', 'description', 'notes', 'category'], title: (r) => r.title, subtitle: (r) => (r.price ? formatMoney(r.price) : r.category), link: (r) => `/deseos?open=${r.id}` },
  { key: 'expenses', label: 'Gastos', table: 'transactions', fields: ['title', 'description', 'notes', 'category'], title: (r) => r.title, subtitle: (r) => `${formatMoney(r.amount)} · ${formatDate(r.date)}`, link: (r) => `/economia?open=${r.id}` },
  { key: 'goals', label: 'Objetivos', table: 'goals', fields: ['title', 'description', 'notes', 'category'], title: (r) => r.title, subtitle: (r) => `${r.progress ?? 0} %`, link: (r) => `/objetivos/${r.id}` },
  { key: 'savings', label: 'Huchas', table: 'savings', fields: ['name', 'description'], title: (r) => r.name, subtitle: (r) => formatMoney(r.target), link: (r) => `/huchas/${r.id}` },
  { key: 'trips', label: 'Viajes', table: 'trips', fields: ['name', 'destination', 'country', 'city', 'description', 'notes'], title: (r) => r.name, subtitle: (r) => r.destination, link: (r) => `/viajes/${r.id}` },
  { key: 'destinations', label: 'Destinos', table: 'destinations', fields: ['name', 'country', 'city', 'description', 'placesOfInterest'], title: (r) => r.name, subtitle: (r) => r.country, link: (r) => `/destinos?open=${r.id}` },
  { key: 'recipes', label: 'Recetas', table: 'recipes', fields: ['title', 'description', 'category', 'notes'], title: (r) => r.title, subtitle: (r) => r.category, link: (r) => `/recetas/${r.id}` },
  { key: 'inventory', label: 'Inventario', table: 'inventory', fields: ['name', 'description', 'category', 'location', 'notes'], title: (r) => r.name, subtitle: (r) => `${r.quantity} ${r.unit ?? ''} · ${r.location ?? r.category}`, link: (r) => `/inventario?open=${r.id}` },
  { key: 'maintenance', label: 'Mantenimiento', table: 'maintenance', fields: ['title', 'description', 'category', 'notes'], title: (r) => r.title, subtitle: (r) => r.category, link: (r) => `/mantenimiento?open=${r.id}` },
  { key: 'pets', label: 'Mascotas', table: 'pets', fields: ['name', 'species', 'breed', 'info'], title: (r) => r.name, subtitle: (r) => r.species, link: (r) => `/mascotas/${r.id}` },
  { key: 'vehicles', label: 'Vehículos', table: 'vehicles', fields: ['brand', 'model', 'version', 'plate', 'info'], title: (r) => `${r.brand} ${r.model}`, subtitle: (r) => r.plate, link: (r) => `/vehiculos/${r.id}` },
  { key: 'documents', label: 'Documentos', table: 'documents', fields: ['name', 'description', 'category', 'notes', 'tags'], title: (r) => r.name, subtitle: (r) => r.category, link: (r) => `/documentos?open=${r.id}` },
  { key: 'notes', label: 'Notas', table: 'notes', fields: ['title', 'content', 'category', 'tags'], title: (r) => r.title || 'Nota sin título', subtitle: (r) => (r.content ?? '').slice(0, 60), link: (r) => `/notas?open=${r.id}` },
  { key: 'projects', label: 'Proyectos', table: 'projects', fields: ['name', 'description', 'category', 'notes'], title: (r) => r.name, subtitle: (r) => r.category, link: (r) => `/proyectos/${r.id}` },
  { key: 'journal', label: 'Diario', table: 'journal', fields: ['title', 'text', 'location', 'tags'], title: (r) => r.title || 'Entrada del diario', subtitle: (r) => formatDate(r.date), link: (r) => `/diario/${r.id}` },
  { key: 'habits', label: 'Hábitos', table: 'habits', fields: ['name', 'description', 'category'], title: (r) => `${r.icon ?? ''} ${r.name}`.trim(), subtitle: (r) => r.category, link: (r) => `/habitos/${r.id}` },
  { key: 'routines', label: 'Rutinas', table: 'routines', fields: ['name', 'description'], title: (r) => r.name, subtitle: (r) => `${r.steps?.length ?? 0} pasos`, link: (r) => `/rutinas/${r.id}` },
  { key: 'subscriptions', label: 'Suscripciones', table: 'subscriptions', fields: ['name', 'description', 'category', 'notes'], title: (r) => r.name, subtitle: (r) => formatMoney(r.amount, r.currency), link: () => '/economia/suscripciones' },
  { key: 'loans', label: 'Préstamos', table: 'loans', fields: ['name', 'lender', 'notes'], title: (r) => r.name, subtitle: (r) => formatMoney(r.principal), link: (r) => `/economia/prestamos/${r.id}` },
  { key: 'homes', label: 'Viviendas', table: 'homes', fields: ['name', 'address', 'notes'], title: (r) => r.name, subtitle: (r) => r.address, link: (r) => `/viviendas/${r.id}` },
  { key: 'homeItems', label: 'Electrodomésticos', table: 'homeItems', fields: ['name', 'brand', 'model', 'serial', 'notes'], title: (r) => r.name, subtitle: (r) => [r.brand, r.model].filter(Boolean).join(' '), link: (r) => `/viviendas/${r.homeId}?tab=items` },
  { key: 'exercises', label: 'Ejercicios', table: 'exercises', fields: ['name', 'equipment', 'description'], title: (r) => r.name, subtitle: (r) => r.equipment, link: () => '/entrenamiento?tab=exercises' },
  { key: 'workoutTemplates', label: 'Rutinas de entrenamiento', table: 'workoutTemplates', fields: ['name', 'kind', 'description'], title: (r) => r.name, subtitle: (r) => r.kind, link: () => '/entrenamiento?tab=templates' },
  { key: 'foods', label: 'Alimentos', table: 'foods', fields: ['name', 'brand'], title: (r) => r.name, subtitle: (r) => (r.kcal ? `${r.kcal} kcal/100 g` : r.brand), link: () => '/salud?tab=nutrition' },
];

/** Interpreta importes en la consulta («45», «45,90», «45 €»): busca movimientos de ese importe exacto. */
export function parseAmountQuery(q: string): number | null {
  const m = q.trim().match(/^(-?\d{1,9}(?:[.,]\d{1,2})?)\s*(€|eur|euros?)?$/i);
  if (!m) return null;
  return Math.round(Number(m[1].replace(',', '.')) * 100);
}

export async function globalSearch(query: string, only?: string[], limitPerGroup = 6): Promise<SearchGroup[]> {
  const q = query.trim();
  if (q.length < 1) return [];
  const groups: SearchGroup[] = [];
  // Importes: «45,90» encuentra movimientos, suscripciones y préstamos de esa cantidad.
  const cents = parseAmountQuery(q);
  if (cents !== null && (!only?.length || only.includes('expenses'))) {
    const abs = Math.abs(cents);
    const rows = await db.transactions.filter((t) => t.amount === abs).reverse().limit(limitPerGroup).toArray();
    if (rows.length) groups.push({ key: 'amount', label: `Importe ${formatMoney(abs)}`, hits: rows.map((r) => ({ id: r.id, title: r.title, subtitle: `${formatMoney(r.amount)} · ${formatDate(r.date)}`, link: `/economia?open=${r.id}` })) });
  }
  // Etiquetas: «#viaje» o el nombre de una etiqueta devuelve los registros etiquetados.
  const tagQ = q.startsWith('#') ? q.slice(1) : q;
  const tags = await db.tags.filter((t) => matches(tagQ, t.name)).toArray();
  if (tags.length && !only?.length) {
    const links = await db.tagLinks.where('tagId').anyOf(tags.map((t) => t.id)).limit(40).toArray();
    const { resolveRecords } = await import('./system/resolve');
    const resolved = await resolveRecords(links.map((l) => ({ table: l.table, recordId: l.recordId })));
    if (resolved.length) groups.push({ key: 'tags', label: `Etiqueta: ${tags.map((t) => t.name).join(', ')}`, hits: resolved.slice(0, limitPerGroup * 2).map((r) => ({ id: r.id, title: r.title, subtitle: r.moduleLabel, link: r.link ?? '/' })) });
  }
  if (q.startsWith('#')) return groups;
  for (const s of SEARCH_SOURCES) {
    if (only?.length && !only.includes(s.key)) continue;
    const rows = await db
      .table(s.table)
      .filter((r: Record<string, any>) => {
        return matches(q, ...s.fields.map((f) => (Array.isArray(r[f]) ? r[f].join(' ') : r[f])));
      })
      .limit(limitPerGroup)
      .toArray();
    if (!rows.length) continue;
    const label = s.key === 'expenses' ? 'Gastos e ingresos' : s.label;
    groups.push({ key: s.key, label, hits: rows.map((r) => ({ id: r.id, title: s.title(r), subtitle: s.subtitle?.(r), link: s.link(r) })) });
  }
  return groups;
}

export const SEARCH_FILTERS = SEARCH_SOURCES.map((s) => ({ key: s.key, label: s.key === 'expenses' ? 'Movimientos' : s.label }));
export { MODULE_BY_KEY };
