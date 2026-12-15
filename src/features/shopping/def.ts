import type { EntityDef } from '@/components/shared/types';
import { SHOPPING_CATEGORIES, UNITS, toOptions } from '@/constants/options';
import { db } from '@/database/db';
import { createRecord } from '@/database/repositories/base';
import { rememberProduct } from './service';

export const shoppingListDef: EntityDef = {
  key: 'shoppingList',
  table: 'shoppingLists',
  singular: 'lista',
  newLabel: 'Nueva lista',
  defaults: () => ({ status: 'active', color: '#6E9E7A', icon: '🛒' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Compra semanal' },
    { name: 'icon', label: 'Icono', type: 'emoji' },
    { name: 'color', label: 'Color', type: 'color' },
    { name: 'date', label: 'Fecha', type: 'date', half: true },
    {
      name: 'status', label: 'Estado', type: 'select', half: true, required: true,
      options: [{ value: 'active', label: 'Activa' }, { value: 'completed', label: 'Completada' }, { value: 'archived', label: 'Archivada' }],
    },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
  ],
};

export const shoppingItemDef: EntityDef = {
  key: 'shoppingItem',
  table: 'shoppingItems',
  singular: 'producto',
  newLabel: 'Nuevo producto',
  defaults: () => ({ bought: 0, quantity: 1, priority: 'medium' }),
  fields: [
    { name: 'name', label: 'Producto', type: 'text', required: true, placeholder: 'Leche, pan, tomates…' },
    { name: 'listId', label: 'Lista', type: 'relation', relation: { table: 'shoppingLists', label: (r) => `${r.icon ?? ''} ${r.name}`.trim(), filter: (r) => r.status === 'active' }, placeholder: 'Lista nueva automática' },
    { name: 'quantity', label: 'Cantidad', type: 'number', half: true, min: 0 },
    { name: 'unit', label: 'Unidad', type: 'select', options: toOptions(UNITS), half: true },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'shopping', baseOptions: SHOPPING_CATEGORIES },
    { name: 'estimatedPrice', label: 'Precio estimado', type: 'money', half: true, advanced: true },
    { name: 'realPrice', label: 'Precio real', type: 'money', half: true, advanced: true },
    { name: 'priority', label: 'Prioridad', type: 'priority', advanced: true },
    { name: 'description', label: 'Descripción', type: 'text', advanced: true },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 1, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: async (v) => {
    let listId = v.listId as string | undefined;
    if (!listId) {
      const active = await db.shoppingLists.where('status').equals('active').reverse().sortBy('updatedAt');
      listId = active[0]?.id ?? (await createRecord('shoppingLists', { name: 'Mi lista', status: 'active', icon: '🛒', color: '#6E9E7A' })).id;
    }
    await rememberProduct({ name: v.name as string, category: v.category as string, unit: v.unit as string, price: (v.realPrice ?? v.estimatedPrice) as number | undefined });
    return { ...v, listId, bought: v.bought ? 1 : 0 };
  },
};
